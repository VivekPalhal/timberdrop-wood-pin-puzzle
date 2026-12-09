import React, { useEffect, useRef, useImperativeHandle, forwardRef, useCallback } from 'react';
import Matter from 'matter-js';
import { ActiveTool, LevelData, MarbleSkinId, PhysicsSnapshot } from '../types/game';
import { getMarbleSkinById } from '../data/marbleSkins';
import { soundEngine } from '../utils/soundEngine';

export interface WoodPuzzleCanvasHandle {
  undoLastMove: () => boolean;
  triggerHint: () => void;
  autoPullNextOptimalPin: () => boolean;
  resetLevelPhysics: () => void;
  canUndo: () => boolean;
}

interface WoodPuzzleCanvasProps {
  level: LevelData;
  isPaused: boolean;
  activeTool: ActiveTool;
  selectedSkin?: MarbleSkinId;
  customBackdropUrl?: string | null;
  onToolConsumed: (tool: ActiveTool) => void;
  onWin: (wrongPulls: number) => void;
  onLose: (reason: 'OUT_OF_BOUNDS' | 'HAZARD_CUP') => void;
  onUndoCountChange: (count: number) => void;
}

interface RuntimePin {
  id: number;
  index: number;
  x: number;
  y: number;
  color: 'wood' | 'brass' | 'crimson';
  label?: string;
  body: Matter.Body;
  pulled: boolean;
  pullAnimProgress: number; // 0 = intact, 0..1 = popping out, >=1 = gone
  isDrilled?: boolean;
}

interface RuntimePlank {
  index: number;
  body: Matter.Body;
  length: number;
  thickness: number;
  variant: 'oak' | 'maple' | 'walnut';
  initialPinIds: number[];
  activePinIds: number[];
  constraint: Matter.Constraint | null;
  smashed: boolean;
  baseMass: number;
  baseInertia: number;
  baseInverseMass: number;
  baseInverseInertia: number;
}

interface RuntimeStaticBlock {
  body: Matter.Body;
  length: number;
  thickness: number;
}

interface TrailNode {
  x: number;
  y: number;
  alpha: number;
  radius: number;
}

interface RuntimeBall {
  index: number;
  body: Matter.Body;
  radius: number;
  color: 'crimson' | 'gold' | 'cobalt';
  capturedInCup: boolean;
  captureTimer: number;
  trail: TrailNode[];
  stepCounter: number;
  regime: 'airborne' | 'sliding' | 'rolling';
  slipSpeed: number;
  contactPoint: { x: number; y: number } | null;
  contactTangent: { x: number; y: number } | null;
  rollDistanceAccum: number;
  skidSoundCooldown: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rotation: number;
  vRot: number;
  shape: 'circle' | 'splinter' | 'confetti' | 'trail-mote';
  gravityScale?: number;
  decay?: number;
}

export const WoodPuzzleCanvas = forwardRef<WoodPuzzleCanvasHandle, WoodPuzzleCanvasProps>(
  ({ level, isPaused, activeTool, selectedSkin = 'classic', customBackdropUrl = null, onToolConsumed, onWin, onLose, onUndoCountChange }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<Matter.Engine | null>(null);
    const pinsRef = useRef<RuntimePin[]>([]);
    const planksRef = useRef<RuntimePlank[]>([]);
    const staticsRef = useRef<RuntimeStaticBlock[]>([]);
    const ballsRef = useRef<RuntimeBall[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const snapshotsRef = useRef<PhysicsSnapshot[]>([]);

    const hoveredPinRef = useRef<number | null>(null);
    const hoveredPlankRef = useRef<number | null>(null);
    const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
    const hintedPinIndexRef = useRef<number | null>(null);
    const wrongPullsRef = useRef<number>(0);
    const levelEndedRef = useRef<boolean>(false);
    const isPausedRef = useRef<boolean>(isPaused);
    const activeToolRef = useRef<ActiveTool>(activeTool);
    const selectedSkinRef = useRef<MarbleSkinId>(selectedSkin);
    const customBackdropImgRef = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
      if (!customBackdropUrl) {
        customBackdropImgRef.current = null;
        return;
      }
      const img = new Image();
      img.onload = () => {
        customBackdropImgRef.current = img;
      };
      img.src = customBackdropUrl;
    }, [customBackdropUrl]);

    useEffect(() => {
      isPausedRef.current = isPaused;
    }, [isPaused]);

    useEffect(() => {
      activeToolRef.current = activeTool;
    }, [activeTool]);

    useEffect(() => {
      selectedSkinRef.current = selectedSkin;
    }, [selectedSkin]);

    const spawnParticles = useCallback(
      (x: number, y: number, count: number, type: 'sawdust' | 'splinter' | 'confetti' | 'hazard') => {
        const colors =
          type === 'confetti'
            ? ['#4ADE80', '#FBBF24', '#F87171', '#60A5FA', '#A78BFA', '#F472B6']
            : type === 'hazard'
              ? ['#EF4444', '#7F1D1D', '#FCA5A5', '#525252']
              : ['#E5B887', '#C88A4B', '#8B5428', '#FFF3E0'];

        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed =
            type === 'confetti'
              ? 2 + Math.random() * 6.5
              : type === 'splinter'
                ? 1.5 + Math.random() * 5
                : 0.8 + Math.random() * 3;
          particlesRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - (type === 'confetti' ? 3.5 : 1.2),
            size: type === 'splinter' ? 8 + Math.random() * 8 : type === 'confetti' ? 6 + Math.random() * 5 : 3 + Math.random() * 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            alpha: 1,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.25,
            shape: type === 'splinter' ? 'splinter' : type === 'confetti' ? 'confetti' : 'circle',
          });
        }
      },
      []
    );

    const syncPlankConstraints = useCallback(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const world = engine.world;

      const restoreDynamicMassAndWoodSurface = (plank: RuntimePlank) => {
        Matter.Body.setStatic(plank.body, false);
        plank.body.mass = plank.baseMass;
        plank.body.inertia = plank.baseInertia;
        plank.body.inverseMass = plank.baseInverseMass;
        plank.body.inverseInertia = plank.baseInverseInertia;
        if (plank.body.parts && plank.body.parts[0]) {
          plank.body.parts[0].mass = plank.baseMass;
          plank.body.parts[0].inertia = plank.baseInertia;
          plank.body.parts[0].inverseMass = plank.baseInverseMass;
          plank.body.parts[0].inverseInertia = plank.baseInverseInertia;
        }
        plank.body.friction = 0.08;
        plank.body.frictionStatic = 0.12;
        plank.body.restitution = 0.1;
      };

      planksRef.current.forEach((plank) => {
        if (plank.smashed) return;
        if (plank.constraint) {
          Matter.World.remove(world, plank.constraint);
          plank.constraint = null;
        }

        // Filter to pins that have not been pulled
        plank.activePinIds = plank.activePinIds.filter((pid) => {
          const pinObj = pinsRef.current.find((p) => p.index === pid);
          return pinObj && !pinObj.pulled;
        });

        if (plank.activePinIds.length >= 2) {
          Matter.Body.setStatic(plank.body, true);
          // Matter.Body.setStatic(body, true) overwrites friction=1 and restitution=0; restore §4.2 wood properties
          plank.body.friction = 0.08;
          plank.body.frictionStatic = 0.12;
          plank.body.restitution = 0.1;
        } else if (plank.activePinIds.length === 1) {
          restoreDynamicMassAndWoodSurface(plank);
          const pinObj = pinsRef.current.find((p) => p.index === plank.activePinIds[0]);
          if (pinObj) {
            const offset = {
              x: pinObj.x - plank.body.position.x,
              y: pinObj.y - plank.body.position.y,
            };
            const constraint = Matter.Constraint.create({
              bodyA: plank.body,
              pointA: offset,
              pointB: { x: pinObj.x, y: pinObj.y },
              stiffness: 0.99,
              damping: 0.05,
              length: 0,
            });
            plank.constraint = constraint;
            Matter.World.add(world, constraint);
          }
        } else {
          restoreDynamicMassAndWoodSurface(plank);
        }
      });
    }, []);

    const saveSnapshot = useCallback(() => {
      const snapshot: PhysicsSnapshot = {
        pulledPinIndices: pinsRef.current.filter((p) => p.pulled && !p.isDrilled).map((p) => p.index),
        smashedPlankIndices: planksRef.current.filter((pl) => pl.smashed).map((pl) => pl.index),
        drilledPins: pinsRef.current
          .filter((p) => p.isDrilled && !p.pulled)
          .map((p) => ({ x: p.x, y: p.y, id: p.index })),
        plankStates: planksRef.current.map((pl) => ({
          index: pl.index,
          x: pl.body.position.x,
          y: pl.body.position.y,
          angle: pl.body.angle,
          vx: pl.body.velocity.x,
          vy: pl.body.velocity.y,
          angularVelocity: pl.body.angularVelocity,
        })),
        ballStates: ballsRef.current.map((b) => ({
          index: b.index,
          x: b.body.position.x,
          y: b.body.position.y,
          angle: b.body.angle,
          vx: b.body.velocity.x,
          vy: b.body.velocity.y,
          angularVelocity: b.body.angularVelocity,
          capturedInCup: b.capturedInCup,
        })),
      };
      snapshotsRef.current.push(snapshot);
      onUndoCountChange(snapshotsRef.current.length);
    }, [onUndoCountChange]);

    const buildWorld = useCallback(() => {
      if (engineRef.current) {
        Matter.World.clear(engineRef.current.world, false);
        Matter.Engine.clear(engineRef.current);
      }

      const engine = Matter.Engine.create({
        gravity: { x: 0, y: 0.68, scale: 0.001 },
        positionIterations: 10,
        velocityIterations: 8,
      });
      engineRef.current = engine;
      const world = engine.world;

      pinsRef.current = [];
      planksRef.current = [];
      staticsRef.current = [];
      ballsRef.current = [];
      particlesRef.current = [];
      snapshotsRef.current = [];
      hintedPinIndexRef.current = null;
      wrongPullsRef.current = 0;
      levelEndedRef.current = false;
      onUndoCountChange(0);
      soundEngine.resetLevelAudioState(level);

      // 1. Create Pins (recessed plank bolts do not snag rolling marbles on top of planks)
      const boltedPinIndices = new Set<number>();
      (level.planks || []).forEach((pl) => {
        (pl.pinIds || []).forEach((pid) => boltedPinIndices.add(pid));
      });

      (level.pins || []).forEach((pinDef, index) => {
        const category = 1 << Math.min(index + 2, 28);
        const isBoltedPin = boltedPinIndices.has(index);
        const body = Matter.Bodies.circle(pinDef.x, pinDef.y, 12, {
          isStatic: true,
          restitution: 0.2,
          friction: 0.04,
          frictionStatic: 0.06,
          collisionFilter: {
            category,
            // Exclude marble category (0x0001) from colliding with recessed plank hinge bolts
            mask: isBoltedPin ? 0xffffffff & ~0x0001 : 0xffffffff,
          },
          label: `pin-${index}`,
        });
        Matter.World.add(world, body);
        pinsRef.current.push({
          id: pinDef.id ?? index,
          index,
          x: pinDef.x,
          y: pinDef.y,
          color: pinDef.color || 'wood',
          label: pinDef.label,
          body,
          pulled: false,
          pullAnimProgress: 0,
        });
      });

      // 2. Create Static Wooden Rails / Stopper Pegs (matching §4.2 wood surface properties)
      (level.staticBlocks || []).forEach((blockDef) => {
        const [p1, p2] = blockDef.points;
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const length = Math.max(18, Math.hypot(dx, dy));
        const thickness = blockDef.thickness || 18;
        const cx = (p1[0] + p2[0]) / 2;
        const cy = (p1[1] + p2[1]) / 2;
        const angle = Math.atan2(dy, dx);

        const body = Matter.Bodies.rectangle(cx, cy, length, thickness, {
          isStatic: true,
          angle,
          friction: 0.08,
          frictionStatic: 0.12,
          restitution: 0.1,
          slop: 0.01,
          chamfer: { radius: Math.min(6, thickness / 2 - 1) },
          label: 'static-block',
        });
        // Restore §4.2 wood surface properties after isStatic:true initialization
        body.friction = 0.08;
        body.frictionStatic = 0.12;
        body.restitution = 0.1;

        Matter.World.add(world, body);
        staticsRef.current.push({ body, length, thickness });
      });

      // 3. Create Dynamic / Pinned Wooden Planks (§4.2 Plank Surface Body Setup)
      (level.planks || []).forEach((plankDef, index) => {
        const [p1, p2] = plankDef.points;
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const length = Math.hypot(dx, dy);
        const thickness = plankDef.thickness || 22;
        const cx = (p1[0] + p2[0]) / 2;
        const cy = (p1[1] + p2[1]) / 2;
        const angle = Math.atan2(dy, dx);

        // Exclude bolted pins from colliding with this plank
        let mask = 0xffffffff;
        (plankDef.pinIds || []).forEach((pid) => {
          mask &= ~(1 << Math.min(pid + 2, 28));
        });

        // Always create as dynamic (isStatic: false) first so Matter.js computes finite mass & inertia
        const body = Matter.Bodies.rectangle(cx, cy, length, thickness, {
          isStatic: false,
          angle,
          friction: 0.08,          // matches/complements the marble's kinetic friction (§4.2)
          frictionStatic: 0.12,    // static friction threshold (§4.2)
          restitution: 0.1,        // planks themselves shouldn't be bouncy (§4.2)
          density: 0.008,          // heavier than marble (0.004) so marble doesn't push plank around (§4.2)
          frictionAir: 0.012,
          slop: 0.01,
          chamfer: { radius: 7 },
          collisionFilter: {
            category: 0x0002,
            mask,
          },
          label: `plank-${index}`,
        });

        const baseMass = Number.isFinite(body.mass) && body.mass > 0 ? body.mass : length * thickness * 0.008;
        const baseInertia =
          Number.isFinite(body.inertia) && body.inertia > 0
            ? body.inertia
            : (baseMass * (length * length + thickness * thickness)) / 12;

        Matter.World.add(world, body);
        planksRef.current.push({
          index,
          body,
          length,
          thickness,
          variant: plankDef.variant || 'oak',
          initialPinIds: [...(plankDef.pinIds || [])],
          activePinIds: [...(plankDef.pinIds || [])],
          constraint: null,
          smashed: false,
          baseMass,
          baseInertia,
          baseInverseMass: 1 / baseMass,
          baseInverseInertia: 1 / baseInertia,
        });
      });

      syncPlankConstraints();

      // 4. Create Cup Walls (Win & Hazard Cups)
      (level.cups || []).forEach((cup, idx) => {
        const r = cup.radius;
        const wallHeight = 72;
        const leftWall = Matter.Bodies.rectangle(cup.x - r + 4, cup.y + 2, 12, wallHeight, {
          isStatic: true,
          angle: -0.12,
          friction: 0.12,
          restitution: 0.24,
          label: `cup-wall-${idx}-L`,
        });
        const rightWall = Matter.Bodies.rectangle(cup.x + r - 4, cup.y + 2, 12, wallHeight, {
          isStatic: true,
          angle: 0.12,
          friction: 0.12,
          restitution: 0.24,
          label: `cup-wall-${idx}-R`,
        });
        const bottomFloor = Matter.Bodies.rectangle(cup.x, cup.y + 34, r * 1.85, 14, {
          isStatic: true,
          friction: 0.65,
          restitution: 0.14,
          label: `cup-floor-${idx}`,
        });
        Matter.World.add(world, [leftWall, rightWall, bottomFloor]);
      });

      // 5. Create Balls (§4.1 Ball / Marble Body Setup)
      const allBallDefs = [level.ball, ...(level.extraBalls || [])].filter(Boolean);
      allBallDefs.forEach((ballDef, idx) => {
        const radius = ballDef.radius || 18;
        const body = Matter.Bodies.circle(ballDef.x, ballDef.y, radius, {
          restitution: 0.25,      // slight bounce on impact, settles quickly (not a superball)
          friction: 0.08,         // kinetic friction vs. other surfaces while sliding
          frictionStatic: 0.12,   // slightly higher static friction threshold (realistic: static > kinetic)
          frictionAir: 0.001,     // very small air resistance so it doesn't feel like moving through syrup
          density: 0.004,         // tuned so marble mass feels right relative to plank mass (0.008)
          slop: 0.01,             // small allowed overlap for stable resting contact
          collisionFilter: {
            category: 0x0001,
            mask: 0xffffffff,
          },
          label: `ball-${idx}`,
        });
        Matter.World.add(world, body);
        ballsRef.current.push({
          index: idx,
          body,
          radius,
          color: ballDef.color || 'crimson',
          capturedInCup: false,
          captureTimer: 0,
          trail: [],
          stepCounter: 0,
          regime: 'airborne',
          slipSpeed: 0,
          contactPoint: null,
          contactTangent: null,
          rollDistanceAccum: 0,
          skidSoundCooldown: 0,
        });
      });

      // 6. Listen for wood & marble collision sounds and subtle sawdust puffs on impact
      Matter.Events.on(engine, 'collisionStart', (event) => {
        for (const pair of event.pairs) {
          const speedA = Matter.Vector.magnitude(pair.bodyA.velocity);
          const speedB = Matter.Vector.magnitude(pair.bodyB.velocity);
          const relSpeed = Math.hypot(
            pair.bodyA.velocity.x - pair.bodyB.velocity.x,
            pair.bodyA.velocity.y - pair.bodyB.velocity.y
          );
          if (relSpeed > 0.42 && (speedA > 0.35 || speedB > 0.35)) {
            const isBallCollision =
              pair.bodyA.label?.startsWith('ball-') || pair.bodyB.label?.startsWith('ball-');
            const contact = pair.collision.supports[0];
            const contactX =
              contact?.x ?? (pair.bodyA.position.x + pair.bodyB.position.x) * 0.5;
            const intensity = Math.min(1, relSpeed / 5.5);

            if (isBallCollision) {
              const skinMat = getMarbleSkinById(selectedSkinRef.current).materialTag;
              soundEngine.playMarbleImpact(skinMat, relSpeed, contactX);
            } else if (relSpeed > 0.85) {
              soundEngine.playWoodKnock(intensity, contactX);
            }
            if (contact && relSpeed > 1.8) {
              spawnParticles(contact.x, contact.y, 6, 'sawdust');
            }
            break;
          }
        }
      });
    }, [level, onUndoCountChange, spawnParticles, syncPlankConstraints]);

    useEffect(() => {
      buildWorld();
    }, [buildWorld]);

    const pullPinByIndex = useCallback(
      (pinIndex: number) => {
        const engine = engineRef.current;
        if (!engine || levelEndedRef.current) return false;
        const pin = pinsRef.current.find((p) => p.index === pinIndex);
        if (!pin || pin.pulled) return false;

        saveSnapshot();

        // Check if this pull matches the expected next optimal pin
        const unpulledSolutionPins = (level.solutionOrder || []).filter((solIdx) => {
          const p = pinsRef.current.find((item) => item.index === solIdx);
          return p && !p.pulled;
        });
        if (unpulledSolutionPins.length > 0 && unpulledSolutionPins[0] !== pinIndex) {
          wrongPullsRef.current += 1;
        }

        pin.pulled = true;
        pin.pullAnimProgress = 0.01;
        if (hintedPinIndexRef.current === pinIndex) {
          hintedPinIndexRef.current = null;
        }

        Matter.World.remove(engine.world, pin.body);
        syncPlankConstraints();

        // Wake up all dynamic planks and balls so gravity acts immediately
        let anyPlankFreed = false;
        planksRef.current.forEach((pl) => {
          if (!pl.smashed && !pl.body.isStatic) {
            anyPlankFreed = true;
            Matter.Sleeping.set(pl.body, false);
            // Tiny nudge to break static equilibrium when a lock pin is removed
            Matter.Body.setAngularVelocity(pl.body, pl.body.angularVelocity + 0.0005);
          }
        });
        ballsRef.current.forEach((b) => {
          Matter.Sleeping.set(b.body, false);
          Matter.Body.applyForce(b.body, b.body.position, { x: 0.00005, y: 0.0001 });
        });

        soundEngine.playPinPop(pin.color, pin.x);
        if (anyPlankFreed) {
          soundEngine.playPlankSwing(0.055, pin.x);
        }
        spawnParticles(pin.x, pin.y, 14, 'sawdust');
        return true;
      },
      [level.solutionOrder, saveSnapshot, spawnParticles, syncPlankConstraints]
    );

    const smashPlankByIndex = useCallback(
      (plankIndex: number) => {
        const engine = engineRef.current;
        if (!engine || levelEndedRef.current) return false;
        const plank = planksRef.current.find((p) => p.index === plankIndex);
        if (!plank || plank.smashed) return false;

        saveSnapshot();
        plank.smashed = true;
        if (plank.constraint) {
          Matter.World.remove(engine.world, plank.constraint);
          plank.constraint = null;
        }
        Matter.World.remove(engine.world, plank.body);

        soundEngine.playHammerSmash(plank.body.position.x);
        spawnParticles(plank.body.position.x, plank.body.position.y, 24, 'splinter');
        return true;
      },
      [saveSnapshot, spawnParticles]
    );

    const drillNewPinAt = useCallback(
      (x: number, y: number) => {
        const engine = engineRef.current;
        if (!engine || levelEndedRef.current) return false;

        saveSnapshot();
        const newIndex = pinsRef.current.length;
        const category = 1 << Math.min(newIndex + 2, 28);

        const body = Matter.Bodies.circle(x, y, 12, {
          isStatic: true,
          restitution: 0.3,
          friction: 0.001,
          frictionStatic: 0.001,
          collisionFilter: {
            category,
            mask: 0xffffffff,
          },
          label: `pin-${newIndex}`,
        });

        // Check if drilled inside any active plank; if so, bolt that plank to this new pin!
        planksRef.current.forEach((pl) => {
          if (pl.smashed) return;
          if (Matter.Bounds.contains(pl.body.bounds, { x, y })) {
            if (Matter.Vertices.contains(pl.body.vertices, { x, y })) {
              pl.activePinIds.push(newIndex);
              pl.body.collisionFilter.mask = (pl.body.collisionFilter.mask ?? 0xffffffff) & ~category;
            }
          }
        });

        Matter.World.add(engine.world, body);
        pinsRef.current.push({
          id: newIndex,
          index: newIndex,
          x,
          y,
          color: 'brass',
          label: 'Drilled Pin',
          body,
          pulled: false,
          pullAnimProgress: 0,
          isDrilled: true,
        });

        syncPlankConstraints();
        soundEngine.playDrillInsert(x);
        spawnParticles(x, y, 12, 'sawdust');
        return true;
      },
      [saveSnapshot, spawnParticles, syncPlankConstraints]
    );

    useImperativeHandle(ref, () => ({
      undoLastMove: () => {
        const engine = engineRef.current;
        if (!engine || snapshotsRef.current.length === 0) return false;
        const snap = snapshotsRef.current.pop()!;
        onUndoCountChange(snapshotsRef.current.length);
        levelEndedRef.current = false;

        // Remove any drilled pins not in snapshot
        const keepDrilledIds = new Set(snap.drilledPins.map((d) => d.id));
        pinsRef.current = pinsRef.current.filter((pin) => {
          if (pin.isDrilled && !keepDrilledIds.has(pin.index)) {
            Matter.World.remove(engine.world, pin.body);
            return false;
          }
          return true;
        });

        // Restore original pins
        pinsRef.current.forEach((pin) => {
          const shouldBePulled = snap.pulledPinIndices.includes(pin.index);
          if (pin.pulled && !shouldBePulled) {
            pin.pulled = false;
            pin.pullAnimProgress = 0;
            Matter.World.add(engine.world, pin.body);
          } else if (!pin.pulled && shouldBePulled) {
            pin.pulled = true;
            pin.pullAnimProgress = 1;
            Matter.World.remove(engine.world, pin.body);
          }
        });

        // Restore planks
        planksRef.current.forEach((pl) => {
          const wasSmashed = snap.smashedPlankIndices.includes(pl.index);
          if (pl.smashed && !wasSmashed) {
            pl.smashed = false;
            Matter.World.add(engine.world, pl.body);
          }
          pl.activePinIds = pl.initialPinIds.filter((pid) => !snap.pulledPinIndices.includes(pid));
          const st = snap.plankStates.find((s) => s.index === pl.index);
          if (st && !pl.smashed) {
            Matter.Body.setStatic(pl.body, false);
            Matter.Body.setPosition(pl.body, { x: st.x, y: st.y });
            Matter.Body.setAngle(pl.body, st.angle);
            Matter.Body.setVelocity(pl.body, { x: st.vx, y: st.vy });
            Matter.Body.setAngularVelocity(pl.body, st.angularVelocity);
          }
        });

        syncPlankConstraints();

        // Restore balls
        ballsRef.current.forEach((b) => {
          const st = snap.ballStates.find((s) => s.index === b.index);
          if (st) {
            Matter.Body.setPosition(b.body, { x: st.x, y: st.y });
            Matter.Body.setAngle(b.body, st.angle);
            Matter.Body.setVelocity(b.body, { x: st.vx, y: st.vy });
            Matter.Body.setAngularVelocity(b.body, st.angularVelocity);
            b.capturedInCup = st.capturedInCup;
            b.captureTimer = st.capturedInCup ? 20 : 0;
            b.trail = [];
            b.regime = 'airborne';
            b.slipSpeed = 0;
            b.contactPoint = null;
            b.contactTangent = null;
          }
        });

        soundEngine.playUndoRewind();
        return true;
      },
      triggerHint: () => {
        const nextPinIdx = (level.solutionOrder || []).find((idx) => {
          const p = pinsRef.current.find((item) => item.index === idx);
          return p && !p.pulled;
        });
        if (nextPinIdx !== undefined) {
          hintedPinIndexRef.current = nextPinIdx;
          soundEngine.playHintChime();
          const pin = pinsRef.current.find((p) => p.index === nextPinIdx);
          if (pin) {
            spawnParticles(pin.x, pin.y, 12, 'confetti');
          }
        }
      },
      autoPullNextOptimalPin: () => {
        const nextPinIdx = (level.solutionOrder || []).find((idx) => {
          const p = pinsRef.current.find((item) => item.index === idx);
          return p && !p.pulled;
        });
        if (nextPinIdx !== undefined) {
          return pullPinByIndex(nextPinIdx);
        }
        // Fallback: pull any remaining pin
        const anyPin = pinsRef.current.find((p) => !p.pulled);
        if (anyPin) {
          return pullPinByIndex(anyPin.index);
        }
        return false;
      },
      resetLevelPhysics: () => {
        buildWorld();
      },
      canUndo: () => snapshotsRef.current.length > 0,
    }));

    // Main Frame-Rate Independent 60Hz Physics & Canvas Render Loop
    useEffect(() => {
      let animationFrameId: number;
      let lastTime = performance.now();
      let accumulator = 0;
      const FIXED_STEP_MS = 1000 / 60;
      const MAX_BALL_SPEED = 8.5;
      const MAX_PLANK_ANGULAR_SPEED = 0.085;

      const renderLoop = (currentTime: number) => {
        const rawDelta = Math.min(50, Math.max(0, currentTime - lastTime));
        lastTime = currentTime;
        const dtScale = rawDelta / FIXED_STEP_MS;

        const canvas = canvasRef.current;
        const engine = engineRef.current;
        if (canvas && engine) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            // 1. Step Physics at a steady 60Hz real-time cadence if not paused
            if (!isPausedRef.current && !levelEndedRef.current) {
              accumulator += rawDelta;

              while (accumulator >= FIXED_STEP_MS) {
                Matter.Engine.update(engine, FIXED_STEP_MS);
                accumulator -= FIXED_STEP_MS;

                // Keep plank rotation smooth and weighty (prevent sudden solver instability)
                for (const pl of planksRef.current) {
                  if (!pl.smashed && !pl.body.isStatic) {
                    if (Math.abs(pl.body.angularVelocity) > MAX_PLANK_ANGULAR_SPEED) {
                      Matter.Body.setAngularVelocity(
                        pl.body,
                        Math.sign(pl.body.angularVelocity) * MAX_PLANK_ANGULAR_SPEED
                      );
                    }
                  }
                }

                // Collect active wooden surfaces (dynamic planks + static wooden blocks) for §1–§3 contact analysis
                const woodSurfaces: Matter.Body[] = [];
                for (const pl of planksRef.current) {
                  if (!pl.smashed) woodSurfaces.push(pl.body);
                }
                for (const st of staticsRef.current) {
                  woodSurfaces.push(st.body);
                }

                // Evaluate Marble Sliding vs. Rolling Regimes (§1, §2, §3)
                let allBallsCaptured = ballsRef.current.length > 0;
                for (const ball of ballsRef.current) {
                  const speed = Matter.Vector.magnitude(ball.body.velocity);
                  if (speed > MAX_BALL_SPEED) {
                    const ratio = MAX_BALL_SPEED / speed;
                    Matter.Body.setVelocity(ball.body, {
                      x: ball.body.velocity.x * ratio,
                      y: ball.body.velocity.y * ratio,
                    });
                  }

                  const bx = ball.body.position.x;
                  const by = ball.body.position.y;
                  ball.stepCounter += 1;
                  if (ball.skidSoundCooldown > 0) ball.skidSoundCooldown -= 1;

                  // Detect active contact between marble and wooden planks/ramps
                  const activeCollisions = Matter.Query.collides(ball.body, woodSurfaces);
                  if (activeCollisions.length > 0 && !ball.capturedInCup) {
                    const col = activeCollisions[0];
                    const surfaceBody = col.bodyA === ball.body ? col.bodyB : col.bodyA;

                    // Ensure normal n points from wooden surface into the marble center
                    let nx = col.normal.x;
                    let ny = col.normal.y;
                    const toBallX = bx - surfaceBody.position.x;
                    const toBallY = by - surfaceBody.position.y;
                    if (nx * toBallX + ny * toBallY < 0) {
                      nx = -nx;
                      ny = -ny;
                    }

                    // Surface tangent vector t (90 deg clockwise from outward normal in y-down coords)
                    const tx = -ny;
                    const ty = nx;

                    // Contact point on marble rim
                    const cx = bx - nx * ball.radius;
                    const cy = by - ny * ball.radius;
                    ball.contactPoint = { x: cx, y: cy };
                    ball.contactTangent = { x: tx, y: ty };

                    // Supporting plank's linear velocity at the contact point (§3 sudden plank rotation)
                    const rx = cx - surfaceBody.position.x;
                    const ry = cy - surfaceBody.position.y;
                    const vPlankX = surfaceBody.velocity.x - surfaceBody.angularVelocity * ry;
                    const vPlankY = surfaceBody.velocity.y + surfaceBody.angularVelocity * rx;

                    // Marble center velocity relative to supporting plank at contact point
                    const relVx = ball.body.velocity.x - vPlankX;
                    const relVy = ball.body.velocity.y - vPlankY;
                    const vTangent = relVx * tx + relVy * ty;

                    // Peripheral spin speed: in rolling without slipping (§1.2), v_center_tangent = ω * r
                    const vSpin = ball.body.angularVelocity * ball.radius;
                    const slipVel = vTangent - vSpin;
                    const slipMag = Math.abs(slipVel);
                    ball.slipSpeed = slipMag;

                    if (
                      slipMag > 0.32 &&
                      (Math.abs(vTangent) > 0.35 || Math.abs(surfaceBody.angularVelocity) > 0.012)
                    ) {
                      // §1.1 Sliding (Kinetic Friction) Regime — marble is skidding before catching spin
                      ball.regime = 'sliding';
                      if (ball.skidSoundCooldown === 0 && slipMag > 0.75) {
                        soundEngine.playWoodSkid(Math.min(1, slipMag / 3.2), bx);
                        ball.skidSoundCooldown = 14;
                      }
                      // Kick up fine kinetic-friction sawdust micro-particles at the contact point
                      if (ball.stepCounter % 2 === 0) {
                        const slipDir = Math.sign(slipVel) || 1;
                        particlesRef.current.push({
                          x: cx + (Math.random() - 0.5) * 4,
                          y: cy + (Math.random() - 0.5) * 4,
                          vx: -tx * slipDir * (0.4 + Math.min(1.6, slipMag * 0.35)) + (Math.random() - 0.5) * 0.4,
                          vy: -ty * slipDir * 0.3 - 0.25 - Math.random() * 0.35,
                          size: 1.8 + Math.random() * 1.8,
                          color: '#FDE68A',
                          alpha: Math.min(0.78, 0.28 + slipMag * 0.16),
                          rotation: Math.random() * Math.PI * 2,
                          vRot: (Math.random() - 0.5) * 0.15,
                          shape: 'splinter',
                          gravityScale: 0.35,
                          decay: 0.038,
                        });
                      }
                    } else if (Math.abs(vTangent) > 0.14) {
                      // §1.2 Rolling Without Slipping (Static Friction) Regime
                      ball.regime = 'rolling';
                      ball.rollDistanceAccum += Math.abs(vTangent);
                      if (ball.rollDistanceAccum >= 38) {
                        ball.rollDistanceAccum = 0;
                        const skinMat = getMarbleSkinById(selectedSkinRef.current).materialTag;
                        soundEngine.playMarbleRollTick(
                          Math.min(1, Math.abs(vTangent) / 4.5),
                          skinMat,
                          bx
                        );
                      }
                    } else {
                      ball.regime = 'rolling';
                    }
                  } else {
                    // §3 Free-falling / projectile body when separated from plank
                    ball.regime = 'airborne';
                    ball.slipSpeed = 0;
                    ball.contactPoint = null;
                    ball.contactTangent = null;
                  }

                  // Fade existing trail nodes smoothly
                  for (let t = ball.trail.length - 1; t >= 0; t--) {
                    ball.trail[t].alpha -= 0.042;
                    ball.trail[t].radius *= 0.965;
                    if (ball.trail[t].alpha <= 0.02) {
                      ball.trail.splice(t, 1);
                    }
                  }

                  // Record fading ribbon trail nodes & spawn subtle rolling wood-dust motes
                  if (speed > 0.45 && !ball.capturedInCup) {
                    const speedRatio = Math.min(1, speed / 5.5);
                    ball.trail.push({
                      x: bx,
                      y: by,
                      alpha: 0.28 * speedRatio + 0.08,
                      radius: ball.radius * (0.55 + 0.25 * speedRatio),
                    });
                    if (ball.trail.length > 18) ball.trail.shift();

                    // Spawn subtle fading particle motes along the contact wake
                    if (ball.stepCounter % 2 === 0) {
                      const vx = ball.body.velocity.x;
                      const vy = ball.body.velocity.y;
                      const normX = speed > 0.01 ? vx / speed : 0;
                      const normY = speed > 0.01 ? vy / speed : 1;

                      // Emit near the rolling underside/wake of the marble
                      const emitX =
                        bx - normX * (ball.radius * 0.65) + (Math.random() - 0.5) * 6;
                      const emitY =
                        by - normY * (ball.radius * 0.4) + ball.radius * 0.35 + (Math.random() - 0.5) * 5;

                      const skinDef = getMarbleSkinById(selectedSkinRef.current);
                      const motePalette =
                        selectedSkinRef.current !== 'classic'
                          ? skinDef.colors.motePalette
                          : ball.color === 'gold'
                            ? ['#FEF08A', '#FDE68A', '#F59E0B', '#FFF8EE']
                            : ball.color === 'cobalt'
                              ? ['#BFDBFE', '#93C5FD', '#FDE68A', '#FFF8EE']
                              : ['#FECDD3', '#FDA4AF', '#FDE68A', '#E6A862'];

                      particlesRef.current.push({
                        x: emitX,
                        y: emitY,
                        vx: -vx * 0.14 + (Math.random() - 0.5) * 0.45,
                        vy: -0.18 - Math.random() * 0.32,
                        size: 2.2 + Math.random() * 2.4 * speedRatio,
                        color: motePalette[Math.floor(Math.random() * motePalette.length)],
                        alpha: 0.52 * speedRatio + 0.18,
                        rotation: Math.random() * Math.PI * 2,
                        vRot: (Math.random() - 0.5) * 0.08,
                        shape: 'trail-mote',
                        gravityScale: -0.01,
                        decay: 0.022 + Math.random() * 0.01,
                      });
                    }
                  }

                  // Check Cup Zones
                  for (const cup of level.cups || []) {
                    if (Math.abs(bx - cup.x) < cup.radius - 6 && by > cup.y - 36 && by < cup.y + 36) {
                      if (cup.type === 'hazard') {
                        if (!levelEndedRef.current) {
                          levelEndedRef.current = true;
                          soundEngine.playLoseSound('HAZARD_CUP');
                          spawnParticles(bx, by, 28, 'hazard');
                          setTimeout(() => onLose('HAZARD_CUP'), 550);
                        }
                      } else {
                        ball.captureTimer += 1;
                        if (ball.captureTimer === 18 && !ball.capturedInCup) {
                          ball.capturedInCup = true;
                          const totalMarbles = ballsRef.current.length;
                          const capturedSoFar = ballsRef.current.filter((b) => b.capturedInCup).length;
                          soundEngine.playCupCapture({
                            isFinalMarble: capturedSoFar >= totalMarbles,
                            totalMarbles,
                            x: cup.x,
                          });
                          spawnParticles(cup.x, cup.y - 10, 34, 'confetti');
                        }
                      }
                    }
                  }

                  if (!ball.capturedInCup) {
                    allBallsCaptured = false;
                  }

                  // Check Out of Bounds
                  if ((by > 635 || bx < -40 || bx > 840) && !levelEndedRef.current) {
                    levelEndedRef.current = true;
                    soundEngine.playLoseSound('OUT_OF_BOUNDS');
                    setTimeout(() => onLose('OUT_OF_BOUNDS'), 350);
                  }
                }

                if (allBallsCaptured && !levelEndedRef.current) {
                  levelEndedRef.current = true;
                  setTimeout(() => {
                    soundEngine.playWinFanfare();
                    onWin(wrongPullsRef.current);
                  }, 520);
                }
              }
            } else {
              accumulator = 0;
            }

            // 2. Render Carved Wood Workshop Board Background (or Custom AI Workshop Backdrop)
            ctx.clearRect(0, 0, 800, 600);

            if (customBackdropImgRef.current) {
              ctx.save();
              ctx.drawImage(customBackdropImgRef.current, 0, 0, 800, 600);
              // Subtle warm varnish overlay so pins, planks, and marbles stay high-contrast
              ctx.fillStyle = 'rgba(42, 22, 8, 0.22)';
              ctx.fillRect(0, 0, 800, 600);
              ctx.restore();
            } else {
              // Vertical oak planks background
              const plankCount = 8;
              const plankWidth = 800 / plankCount;
              for (let i = 0; i < plankCount; i++) {
                const px = i * plankWidth;
                const grad = ctx.createLinearGradient(px, 0, px + plankWidth, 600);
                if (i % 2 === 0) {
                  grad.addColorStop(0, '#D7A368');
                  grad.addColorStop(0.5, '#CC9558');
                  grad.addColorStop(1, '#C1894C');
                } else {
                  grad.addColorStop(0, '#CF9A5E');
                  grad.addColorStop(0.5, '#C48D50');
                  grad.addColorStop(1, '#B98144');
                }
                ctx.fillStyle = grad;
                ctx.fillRect(px, 0, plankWidth, 600);

                // Subtle vertical plank seam
                ctx.strokeStyle = 'rgba(74, 42, 20, 0.22)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(px, 0);
                ctx.lineTo(px, 600);
                ctx.stroke();

                // Subtle wood grain curves
                ctx.strokeStyle = 'rgba(92, 51, 23, 0.08)';
                ctx.lineWidth = 1.5;
                for (let g = 1; g <= 3; g++) {
                  ctx.beginPath();
                  ctx.moveTo(px + g * 24, 0);
                  ctx.bezierCurveTo(
                    px + g * 24 + (i % 2 === 0 ? 12 : -12),
                    200,
                    px + g * 24 + (i % 2 === 0 ? -10 : 10),
                    400,
                    px + g * 24,
                    600
                  );
                  ctx.stroke();
                }
              }
            }

            // Workshop Outer Carved Frame Border
            ctx.strokeStyle = '#4A2C18';
            ctx.lineWidth = 14;
            ctx.strokeRect(7, 7, 786, 586);
            ctx.strokeStyle = '#784727';
            ctx.lineWidth = 3;
            ctx.strokeRect(14, 14, 772, 572);

            // Corner Brass Bolts on Frame
            const corners = [
              [24, 24],
              [776, 24],
              [24, 576],
              [776, 576],
            ];
            corners.forEach(([cx, cy]) => {
              ctx.fillStyle = '#3E210B';
              ctx.beginPath();
              ctx.arc(cx, cy, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#D99B4E';
              ctx.beginPath();
              ctx.arc(cx - 1, cy - 1, 4, 0, Math.PI * 2);
              ctx.fill();
            });

            // 3. Render Drill Guide Sockets
            (level.drillSockets || []).forEach((sock) => {
              ctx.save();
              ctx.strokeStyle = activeToolRef.current === 'DRILL' ? '#FBBF24' : 'rgba(62, 33, 11, 0.35)';
              ctx.lineWidth = activeToolRef.current === 'DRILL' ? 2.5 : 1.5;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.arc(sock.x, sock.y, 13, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });

            // 4. Render Static Wooden Ramps & Stopper Pegs
            staticsRef.current.forEach((st) => {
              const { position, angle } = st.body;
              ctx.save();
              ctx.translate(position.x, position.y);
              ctx.rotate(angle);

              // Drop shadow
              ctx.fillStyle = 'rgba(30, 14, 5, 0.28)';
              ctx.beginPath();
              ctx.roundRect(-st.length / 2 + 3, -st.thickness / 2 + 5, st.length, st.thickness, 6);
              ctx.fill();

              // Dark walnut static beam
              const grad = ctx.createLinearGradient(0, -st.thickness / 2, 0, st.thickness / 2);
              grad.addColorStop(0, '#6E3F1D');
              grad.addColorStop(0.5, '#542E14');
              grad.addColorStop(1, '#3D1F0B');
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.roundRect(-st.length / 2, -st.thickness / 2, st.length, st.thickness, 6);
              ctx.fill();

              ctx.strokeStyle = '#2A1406';
              ctx.lineWidth = 2.5;
              ctx.stroke();

              // Top bevel highlight
              ctx.strokeStyle = 'rgba(255, 224, 180, 0.2)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(-st.length / 2 + 6, -st.thickness / 2 + 2);
              ctx.lineTo(st.length / 2 - 6, -st.thickness / 2 + 2);
              ctx.stroke();

              // Iron mounting nails on ends
              if (st.length > 45) {
                [-st.length / 2 + 12, st.length / 2 - 12].forEach((nx) => {
                  ctx.fillStyle = '#231208';
                  ctx.beginPath();
                  ctx.arc(nx, 0, 3.5, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = '#9CA3AF';
                  ctx.beginPath();
                  ctx.arc(nx - 0.5, -0.5, 2, 0, Math.PI * 2);
                  ctx.fill();
                });
              } else {
                // Center nail for short stopper peg
                ctx.fillStyle = '#231208';
                ctx.beginPath();
                ctx.arc(0, 0, 4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#D1D5DB';
                ctx.beginPath();
                ctx.arc(-0.5, -0.5, 2.2, 0, Math.PI * 2);
                ctx.fill();
              }

              ctx.restore();
            });

            // 5. Render Movable Pinned Wooden Planks
            planksRef.current.forEach((pl) => {
              if (pl.smashed) return;
              const { position, angle } = pl.body;
              const isHoveredForHammer =
                activeToolRef.current === 'HAMMER' && hoveredPlankRef.current === pl.index;

              ctx.save();
              ctx.translate(position.x, position.y);
              ctx.rotate(angle);

              // 3D Shadow
              ctx.fillStyle = 'rgba(36, 18, 6, 0.32)';
              ctx.beginPath();
              ctx.roundRect(-pl.length / 2 + 4, -pl.thickness / 2 + 6, pl.length, pl.thickness, 8);
              ctx.fill();

              // Wood plank body gradient
              const grad = ctx.createLinearGradient(0, -pl.thickness / 2, 0, pl.thickness / 2);
              if (pl.variant === 'maple') {
                grad.addColorStop(0, '#E6A862');
                grad.addColorStop(0.5, '#D18B42');
                grad.addColorStop(1, '#B36E29');
              } else if (pl.variant === 'walnut') {
                grad.addColorStop(0, '#8C522B');
                grad.addColorStop(0.5, '#703E1D');
                grad.addColorStop(1, '#542B11');
              } else {
                grad.addColorStop(0, '#C8803F');
                grad.addColorStop(0.5, '#AD6629');
                grad.addColorStop(1, '#8F4E19');
              }

              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.roundRect(-pl.length / 2, -pl.thickness / 2, pl.length, pl.thickness, 8);
              ctx.fill();

              // Border (highlight if Hammer tool active)
              ctx.strokeStyle = isHoveredForHammer
                ? '#EF4444'
                : activeToolRef.current === 'HAMMER'
                  ? '#F59E0B'
                  : '#3E210B';
              ctx.lineWidth = isHoveredForHammer ? 4 : 2.8;
              ctx.stroke();

              // Wood grain lines along plank
              ctx.strokeStyle = 'rgba(62, 33, 11, 0.22)';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(-pl.length / 2 + 14, -3);
              ctx.lineTo(pl.length / 2 - 14, -3);
              ctx.moveTo(-pl.length / 2 + 24, 4);
              ctx.lineTo(pl.length / 2 - 24, 4);
              ctx.stroke();

              // Top highlight
              ctx.strokeStyle = 'rgba(255, 240, 215, 0.35)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(-pl.length / 2 + 8, -pl.thickness / 2 + 2.5);
              ctx.lineTo(pl.length / 2 - 8, -pl.thickness / 2 + 2.5);
              ctx.stroke();

              ctx.restore();
            });

            // 6. Render Target & Hazard Cups
            (level.cups || []).forEach((cup) => {
              const r = cup.radius;
              const cx = cup.x;
              const cy = cup.y;
              const isHazard = cup.type === 'hazard';

              ctx.save();
              // Cup shadow
              ctx.fillStyle = 'rgba(25, 12, 4, 0.38)';
              ctx.beginPath();
              ctx.roundRect(cx - r + 4, cy - 30, r * 2, 74, [4, 4, 16, 16]);
              ctx.fill();

              // Cup wooden barrel body
              const cupGrad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
              if (isHazard) {
                cupGrad.addColorStop(0, '#7F1D1D');
                cupGrad.addColorStop(0.25, '#991B1B');
                cupGrad.addColorStop(0.5, '#B91C1C');
                cupGrad.addColorStop(0.75, '#991B1B');
                cupGrad.addColorStop(1, '#651212');
              } else {
                cupGrad.addColorStop(0, '#6B3D1A');
                cupGrad.addColorStop(0.25, '#8F5629');
                cupGrad.addColorStop(0.5, '#A86A38');
                cupGrad.addColorStop(0.75, '#8F5629');
                cupGrad.addColorStop(1, '#583012');
              }

              ctx.fillStyle = cupGrad;
              ctx.beginPath();
              ctx.moveTo(cx - r, cy - 34);
              ctx.lineTo(cx + r, cy - 34);
              ctx.lineTo(cx + r - 6, cy + 38);
              ctx.quadraticCurveTo(cx, cy + 44, cx - r + 6, cy + 38);
              ctx.closePath();
              ctx.fill();

              ctx.strokeStyle = '#2D1708';
              ctx.lineWidth = 3;
              ctx.stroke();

              // Vertical barrel stave lines
              ctx.strokeStyle = 'rgba(35, 16, 5, 0.35)';
              ctx.lineWidth = 1.5;
              [-r * 0.5, 0, r * 0.5].forEach((offset) => {
                ctx.beginPath();
                ctx.moveTo(cx + offset, cy - 32);
                ctx.lineTo(cx + offset * 0.88, cy + 38);
                ctx.stroke();
              });

              // Dark iron barrel hoops
              ctx.fillStyle = '#2C1B10';
              ctx.fillRect(cx - r + 1, cy - 24, r * 2 - 2, 6);
              ctx.fillRect(cx - r + 5, cy + 24, (r - 5) * 2, 6);

              // Top rim opening lip
              ctx.fillStyle = isHazard ? '#450A0A' : '#3E210B';
              ctx.beginPath();
              ctx.ellipse(cx, cy - 34, r, 7, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = isHazard ? '#F87171' : '#C88A4B';
              ctx.lineWidth = 2;
              ctx.stroke();

              // Center Emblem Badge (Checkmark for Win, X for Hazard)
              const badgeRadius = 17;
              ctx.fillStyle = isHazard ? '#EF4444' : '#38B828';
              ctx.beginPath();
              ctx.arc(cx, cy + 3, badgeRadius, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.5;
              ctx.stroke();

              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 3.5;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              if (isHazard) {
                ctx.moveTo(cx - 6, cy - 3);
                ctx.lineTo(cx + 6, cy + 9);
                ctx.moveTo(cx + 6, cy - 3);
                ctx.lineTo(cx - 6, cy + 9);
              } else {
                ctx.moveTo(cx - 7, cy + 3);
                ctx.lineTo(cx - 2, cy + 8);
                ctx.lineTo(cx + 8, cy - 3);
              }
              ctx.stroke();

              ctx.restore();
            });

            // 7. Render Balls (Marbles) & Subtle Fading Motion Trail
            const equippedSkin = getMarbleSkinById(selectedSkinRef.current);
            const useCustomSkin = selectedSkinRef.current !== 'classic';

            ballsRef.current.forEach((b) => {
              const { position, angle } = b.body;
              const r = b.radius;

              // Subtle tapered ribbon & glowing wake nodes behind the marble
              if (b.trail.length > 1) {
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                for (let i = 1; i < b.trail.length; i++) {
                  const prev = b.trail[i - 1];
                  const curr = b.trail[i];
                  const progress = i / b.trail.length;
                  const alpha = Math.max(0, curr.alpha * progress * 0.65);

                  ctx.strokeStyle = useCustomSkin
                    ? `rgba(${equippedSkin.colors.trailRgb}, ${alpha})`
                    : b.color === 'gold'
                      ? `rgba(253, 224, 71, ${alpha})`
                      : b.color === 'cobalt'
                        ? `rgba(147, 197, 253, ${alpha})`
                        : `rgba(253, 164, 175, ${alpha})`;
                  ctx.lineWidth = Math.max(1.5, curr.radius * 1.15 * progress);
                  ctx.beginPath();
                  ctx.moveTo(prev.x, prev.y);
                  ctx.lineTo(curr.x, curr.y);
                  ctx.stroke();

                  // Soft fading core dot
                  ctx.fillStyle = `rgba(255, 248, 238, ${alpha * 0.55})`;
                  ctx.beginPath();
                  ctx.arc(curr.x, curr.y, Math.max(1, curr.radius * 0.38 * progress), 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
              }

              // Kinetic-friction contact-patch skid streak when in Sliding Regime (§1.1)
              if (b.regime === 'sliding' && b.contactPoint && b.contactTangent) {
                const skidLen = Math.min(16, 6 + b.slipSpeed * 3.2);
                ctx.save();
                ctx.strokeStyle = 'rgba(254, 240, 138, 0.68)';
                ctx.lineWidth = 2.6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(
                  b.contactPoint.x - b.contactTangent.x * skidLen,
                  b.contactPoint.y - b.contactTangent.y * skidLen
                );
                ctx.lineTo(
                  b.contactPoint.x + b.contactTangent.x * (skidLen * 0.35),
                  b.contactPoint.y + b.contactTangent.y * (skidLen * 0.35)
                );
                ctx.stroke();
                ctx.restore();
              }

              ctx.save();
              ctx.translate(position.x, position.y);

              // Outer glowing halo if Glowing skin is equipped
              if (useCustomSkin && equippedSkin.materialTag === 'Glowing') {
                const haloGrad = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.65);
                haloGrad.addColorStop(0, 'rgba(74, 222, 128, 0.48)');
                haloGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
                ctx.fillStyle = haloGrad;
                ctx.beginPath();
                ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
                ctx.fill();
              }

              // Drop shadow
              ctx.fillStyle = 'rgba(20, 10, 4, 0.35)';
              ctx.beginPath();
              ctx.arc(3, 5, r, 0, Math.PI * 2);
              ctx.fill();

              // Sphere radial gradient
              const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
              if (useCustomSkin) {
                grad.addColorStop(0, equippedSkin.colors.highlight);
                grad.addColorStop(0.4, equippedSkin.colors.mid);
                grad.addColorStop(1, equippedSkin.colors.shadow);
              } else if (b.color === 'gold') {
                grad.addColorStop(0, '#FEF08A');
                grad.addColorStop(0.35, '#F59E0B');
                grad.addColorStop(1, '#92400E');
              } else if (b.color === 'cobalt') {
                grad.addColorStop(0, '#93C5FD');
                grad.addColorStop(0.35, '#2563EB');
                grad.addColorStop(1, '#1E3A8A');
              } else {
                grad.addColorStop(0, '#FDA4AF');
                grad.addColorStop(0.35, '#E11D48');
                grad.addColorStop(1, '#881337');
              }

              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.fill();

              // Rotating Material Details & Spin Indicator (rotates with marble.angle to show sliding vs. rolling spin)
              ctx.rotate(angle);
              if (useCustomSkin && equippedSkin.materialTag === 'Wooden') {
                // Concentric carved wood rings + grain cross-axis
                ctx.strokeStyle = equippedSkin.colors.stripe;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.66, 0, Math.PI * 1.65);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.35, 0.4, Math.PI * 1.85);
                ctx.stroke();
              } else if (useCustomSkin && equippedSkin.materialTag === 'Glass') {
                // Internal glass ribbon swirl & air bubbles
                ctx.strokeStyle = equippedSkin.colors.stripe;
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(-r * 0.55, 0);
                ctx.bezierCurveTo(-r * 0.2, -r * 0.45, r * 0.2, r * 0.45, r * 0.55, 0);
                ctx.stroke();
                ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
                ctx.beginPath();
                ctx.arc(-r * 0.15, r * 0.22, r * 0.12, 0, Math.PI * 2);
                ctx.arc(r * 0.22, -r * 0.16, r * 0.09, 0, Math.PI * 2);
                ctx.fill();
              } else if (useCustomSkin && equippedSkin.materialTag === 'Glowing') {
                // Dashed glowing energy ring
                ctx.strokeStyle = equippedSkin.colors.stripe;
                ctx.lineWidth = 2.2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
                ctx.stroke();
                ctx.setLineDash([]);
              } else {
                // Classic / Metallic rolling spin stripes + equatorial seam
                ctx.strokeStyle = useCustomSkin
                  ? equippedSkin.colors.stripe
                  : 'rgba(255, 255, 255, 0.42)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.58, -0.75, 0.75);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.58, Math.PI - 0.75, Math.PI + 0.75);
                ctx.stroke();

                // Off-center orientation pips so angular velocity (ω) is unmistakably readable
                ctx.fillStyle = useCustomSkin
                  ? equippedSkin.colors.stripe
                  : 'rgba(255, 255, 255, 0.55)';
                ctx.beginPath();
                ctx.arc(0, -r * 0.55, 2.1, 0, Math.PI * 2);
                ctx.arc(0, r * 0.55, 2.1, 0, Math.PI * 2);
                ctx.fill();
              }

              // Specular gloss dot
              ctx.rotate(-angle);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
              ctx.beginPath();
              ctx.arc(-r * 0.35, -r * 0.35, r * 0.22, 0, Math.PI * 2);
              ctx.fill();

              ctx.strokeStyle = useCustomSkin ? equippedSkin.colors.rim : '#2A1206';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(0, 0, r, 0, Math.PI * 2);
              ctx.stroke();

              ctx.restore();
            });

            // 8. Render Wooden Pins (with Wobble + Pop-Out Animation)
            const nowMs = performance.now();
            pinsRef.current.forEach((pin) => {
              if (pin.pulled && pin.pullAnimProgress >= 1) return;
              if (pin.pulled) {
                pin.pullAnimProgress = Math.min(1, pin.pullAnimProgress + 0.055 * dtScale);
              }

              const isHovered = hoveredPinRef.current === pin.index && !pin.pulled;
              const isHinted = hintedPinIndexRef.current === pin.index && !pin.pulled;

              ctx.save();
              const anim = pin.pullAnimProgress;
              const wobbleX = anim > 0 ? Math.sin(anim * Math.PI * 6) * (1 - anim) * 6 : 0;
              const liftY = anim > 0 ? -anim * 26 : 0;
              const scale = anim > 0 ? 1 + Math.sin(anim * Math.PI) * 0.35 : isHovered ? 1.12 : 1;

              ctx.translate(pin.x + wobbleX, pin.y + liftY);
              ctx.scale(scale, scale);
              ctx.globalAlpha = 1 - anim;

              // Pulsing Hint / Optimal Pin Ring
              if (isHinted) {
                const pulse = 1 + Math.sin(nowMs / 140) * 0.18;
                ctx.save();
                ctx.scale(pulse, pulse);
                ctx.strokeStyle = '#FACC15';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.arc(0, 0, 24, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();

                // Floating "PULL!" badge above hinted pin
                ctx.fillStyle = '#FACC15';
                ctx.font = '700 13px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('PULL!', 0, -28);
              }

              // Dark recessed hole in plank/board
              ctx.fillStyle = '#231208';
              ctx.beginPath();
              ctx.arc(0, 0, 11, 0, Math.PI * 2);
              ctx.fill();

              // 3D Drop Shadow of Pin Head
              ctx.fillStyle = 'rgba(20, 10, 3, 0.45)';
              ctx.beginPath();
              ctx.arc(3, 5, 15, 0, Math.PI * 2);
              ctx.fill();

              // Turned Wooden / Brass Peg Head
              const headGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 15);
              if (pin.color === 'crimson') {
                headGrad.addColorStop(0, '#FCA5A5');
                headGrad.addColorStop(0.35, '#EF4444');
                headGrad.addColorStop(1, '#991B1B');
              } else if (pin.color === 'brass') {
                headGrad.addColorStop(0, '#FEF08A');
                headGrad.addColorStop(0.4, '#EAB308');
                headGrad.addColorStop(1, '#854D0E');
              } else {
                headGrad.addColorStop(0, '#FDE68A');
                headGrad.addColorStop(0.35, '#D97706');
                headGrad.addColorStop(1, '#78350F');
              }

              ctx.fillStyle = headGrad;
              ctx.beginPath();
              ctx.arc(0, 0, 15, 0, Math.PI * 2);
              ctx.fill();

              ctx.strokeStyle = isHovered ? '#FFF8EE' : '#3E210B';
              ctx.lineWidth = isHovered ? 3 : 2.5;
              ctx.stroke();

              // Inner turned wood ring
              ctx.strokeStyle = 'rgba(62, 33, 11, 0.35)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(0, 0, 9, 0, Math.PI * 2);
              ctx.stroke();

              // Specular highlight
              ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
              ctx.beginPath();
              ctx.arc(-4.5, -4.5, 3.2, 0, Math.PI * 2);
              ctx.fill();

              ctx.restore();
            });

            // 9. Render Ghost Preview if Drill or Hammer Tool is Active
            if (pointerPosRef.current && activeToolRef.current !== 'NONE') {
              const { x, y } = pointerPosRef.current;
              ctx.save();
              ctx.translate(x, y);
              if (activeToolRef.current === 'DRILL') {
                ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
                ctx.strokeStyle = '#FACC15';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, 0, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              } else if (activeToolRef.current === 'HAMMER') {
                ctx.strokeStyle = '#EF4444';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, Math.PI * 2);
                ctx.stroke();
              }
              ctx.restore();
            }

            // 10. Update & Render Particles (Sawdust, Splinters, Confetti, Rolling Trail Motes)
            for (let i = particlesRef.current.length - 1; i >= 0; i--) {
              const pt = particlesRef.current[i];
              const gScale = pt.gravityScale !== undefined ? pt.gravityScale : 1;
              const decayRate = pt.decay !== undefined ? pt.decay : 0.014;

              pt.x += pt.vx * dtScale;
              pt.y += pt.vy * dtScale;
              pt.vy += 0.14 * gScale * dtScale;
              pt.rotation += pt.vRot * dtScale;
              pt.alpha -= decayRate * dtScale;

              if (pt.alpha <= 0) {
                particlesRef.current.splice(i, 1);
                continue;
              }

              ctx.save();
              ctx.globalAlpha = Math.max(0, pt.alpha);
              ctx.translate(pt.x, pt.y);
              ctx.rotate(pt.rotation);
              ctx.fillStyle = pt.color;

              if (pt.shape === 'splinter') {
                ctx.fillRect(-pt.size / 2, -2, pt.size, 4);
              } else if (pt.shape === 'confetti') {
                ctx.fillRect(-pt.size / 2, -pt.size / 3, pt.size, (pt.size * 2) / 3);
              } else if (pt.shape === 'trail-mote') {
                const currentRadius = Math.max(0.6, pt.size * Math.min(1, pt.alpha * 1.4));
                ctx.beginPath();
                ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
                ctx.fill();
              } else {
                ctx.beginPath();
                ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }
          }
        }
        animationFrameId = requestAnimationFrame(renderLoop);
      };

      animationFrameId = requestAnimationFrame(renderLoop);
      return () => cancelAnimationFrame(animationFrameId);
    }, [level, onLose, onWin, spawnParticles]);

    // Convert Mouse/Touch Event to 800x600 Virtual Canvas Coordinates
    const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * 800,
        y: ((e.clientY - rect.top) / rect.height) * 600,
      };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const { x, y } = getCanvasCoords(e);
      pointerPosRef.current = { x, y };

      // Check hovered pin
      let foundPin: number | null = null;
      let foundPinX = x;
      for (const pin of pinsRef.current) {
        if (!pin.pulled && Math.hypot(x - pin.x, y - pin.y) <= 26) {
          foundPin = pin.index;
          foundPinX = pin.x;
          break;
        }
      }
      if (foundPin !== null && foundPin !== hoveredPinRef.current) {
        soundEngine.playPinHover(foundPinX);
      }
      hoveredPinRef.current = foundPin;

      // Check hovered plank (for Hammer tool)
      let foundPlank: number | null = null;
      for (const pl of planksRef.current) {
        if (!pl.smashed && Matter.Vertices.contains(pl.body.vertices, { x, y })) {
          foundPlank = pl.index;
          break;
        }
      }
      hoveredPlankRef.current = foundPlank;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (isPaused || levelEndedRef.current) return;
      const { x, y } = getCanvasCoords(e);
      pointerPosRef.current = { x, y };

      // 1. Handle Active Power-Up Tool if selected
      if (activeTool === 'DRILL') {
        if (drillNewPinAt(x, y)) {
          onToolConsumed('DRILL');
        }
        return;
      }

      if (activeTool === 'HAMMER') {
        for (const pl of planksRef.current) {
          if (!pl.smashed && Matter.Vertices.contains(pl.body.vertices, { x, y })) {
            if (smashPlankByIndex(pl.index)) {
              onToolConsumed('HAMMER');
            }
            return;
          }
        }
        return;
      }

      if (activeTool === 'REMOVE_OBSTACLE') {
        for (const pin of pinsRef.current) {
          if (!pin.pulled && Math.hypot(x - pin.x, y - pin.y) <= 30) {
            if (pullPinByIndex(pin.index)) {
              onToolConsumed('REMOVE_OBSTACLE');
            }
            return;
          }
        }
        for (const pl of planksRef.current) {
          if (!pl.smashed && Matter.Vertices.contains(pl.body.vertices, { x, y })) {
            if (smashPlankByIndex(pl.index)) {
              onToolConsumed('REMOVE_OBSTACLE');
            }
            return;
          }
        }
        return;
      }

      // 2. Standard Pin Pull (generous 30px touch target for mobile ergonomics)
      let closestPin: RuntimePin | null = null;
      let minDistance = 30;
      for (const pin of pinsRef.current) {
        if (!pin.pulled) {
          const d = Math.hypot(x - pin.x, y - pin.y);
          if (d <= minDistance) {
            minDistance = d;
            closestPin = pin;
          }
        }
      }

      if (closestPin) {
        pullPinByIndex(closestPin.index);
      }
    };

    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerLeave={() => {
            hoveredPinRef.current = null;
            hoveredPlankRef.current = null;
            pointerPosRef.current = null;
          }}
          className={`w-full max-w-[820px] aspect-[4/3] rounded-2xl shadow-[0_18px_45px_rgba(0,0,0,0.65)] touch-none transition-transform duration-150 ${
            activeTool === 'DRILL'
              ? 'cursor-crosshair ring-4 ring-amber-400'
              : activeTool === 'HAMMER'
                ? 'cursor-pointer ring-4 ring-red-500'
                : activeTool === 'REMOVE_OBSTACLE'
                  ? 'cursor-pointer ring-4 ring-emerald-400'
                  : 'cursor-pointer'
          }`}
        />
      </div>
    );
  }
);
