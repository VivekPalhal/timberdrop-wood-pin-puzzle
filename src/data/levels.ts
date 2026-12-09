import { LevelData } from '../types/game';

export const INITIAL_LEVELS: LevelData[] = [
  // =========================================================================
  // LEVEL 1: First Pin Pull (Single-Pin Tutorial)
  // =========================================================================
  {
    id: 1,
    title: 'The Workshop Ramp',
    subtitle: 'Pull the blocking brass pin to release the marble down the carved oak chute.',
    timeLimit: 180,
    starThresholds: { threeStars: 25, twoStars: 60 },
    pins: [
      { id: 0, x: 365, y: 205, color: 'brass', label: 'Release Pin' },
      { id: 1, x: 225, y: 175, color: 'wood', label: 'Left Bolt' },
      { id: 2, x: 485, y: 315, color: 'wood', label: 'Right Bolt' },
    ],
    planks: [
      // Sloped main ramp bolted by pins 1 & 2
      {
        points: [
          [200, 162],
          [515, 331],
        ],
        pinIds: [1, 2],
        thickness: 22,
        variant: 'oak',
      },
      // Vertical gate plank pinned by pin 0
      {
        points: [
          [365, 130],
          [365, 215],
        ],
        pinIds: [0],
        thickness: 20,
        variant: 'maple',
        isObstacle: true,
      },
    ],
    staticBlocks: [
      // Backstop wall behind ball
      {
        points: [
          [188, 120],
          [188, 175],
        ],
        thickness: 16,
      },
    ],
    ball: { x: 265, y: 145, radius: 18, color: 'crimson' },
    cups: [{ x: 565, y: 455, radius: 44, type: 'win' }],
    solutionOrder: [0],
    hintText: 'Click the bright brass pin (top-center) to swing the vertical gate open! Keep the ramp bolts in place.',
  },

  // =========================================================================
  // LEVEL 2: Hinged Trapdoor
  // =========================================================================
  {
    id: 2,
    title: 'Hinged Trapdoor',
    subtitle: 'Unbolt the right side of the upper shelf so it swings down as a bridge.',
    timeLimit: 180,
    starThresholds: { threeStars: 30, twoStars: 65 },
    pins: [
      { id: 0, x: 240, y: 180, color: 'wood', label: 'Left Hinge' },
      { id: 1, x: 440, y: 180, color: 'brass', label: 'Right Latch' },
    ],
    planks: [
      {
        points: [
          [215, 180],
          [465, 180],
        ],
        pinIds: [0, 1],
        thickness: 22,
        variant: 'maple',
      },
    ],
    staticBlocks: [
      // Left backstop
      {
        points: [
          [205, 125],
          [205, 190],
        ],
        thickness: 16,
      },
      // Stopper peg that catches the swinging plank at a ~28 deg angle
      {
        points: [
          [375, 295],
          [405, 295],
        ],
        thickness: 18,
      },
      // Lower guide rail into cup
      {
        points: [
          [415, 325],
          [505, 375],
        ],
        thickness: 20,
      },
    ],
    ball: { x: 280, y: 145, radius: 18, color: 'crimson' },
    cups: [{ x: 575, y: 475, radius: 46, type: 'win' }],
    drillSockets: [{ x: 440, y: 180 }],
    solutionOrder: [1],
    hintText: 'Pull ONLY the right brass pin so the horizontal plank hinges around the left pin and forms a ramp.',
  },

  // =========================================================================
  // LEVEL 3: Zig-Zag Cascade
  // =========================================================================
  {
    id: 3,
    title: 'Zig-Zag Cascade',
    subtitle: 'Prepare the lower switchback ramp before releasing the marble from the top.',
    timeLimit: 180,
    starThresholds: { threeStars: 35, twoStars: 75 },
    pins: [
      { id: 0, x: 220, y: 150, color: 'wood', label: 'Top Hinge' },
      { id: 1, x: 420, y: 150, color: 'brass', label: 'Top Latch' },
      { id: 2, x: 350, y: 330, color: 'crimson', label: 'Lower Left Latch' },
      { id: 3, x: 560, y: 330, color: 'wood', label: 'Lower Right Hinge' },
    ],
    planks: [
      // Top horizontal shelf (hinges down-right when pin 1 pulled)
      {
        points: [
          [195, 150],
          [445, 150],
        ],
        pinIds: [0, 1],
        thickness: 22,
        variant: 'oak',
      },
      // Lower horizontal shelf (hinges down-left when pin 2 pulled)
      {
        points: [
          [325, 330],
          [585, 330],
        ],
        pinIds: [2, 3],
        thickness: 22,
        variant: 'maple',
      },
    ],
    staticBlocks: [
      // Top left wall
      {
        points: [
          [185, 100],
          [185, 160],
        ],
        thickness: 16,
      },
      // Stopper for top plank
      {
        points: [
          [365, 250],
          [390, 250],
        ],
        thickness: 18,
      },
      // Right bumper wall to keep ball over lower plank
      {
        points: [
          [595, 210],
          [595, 345],
        ],
        thickness: 18,
      },
      // Stopper for lower plank
      {
        points: [
          [410, 425],
          [435, 425],
        ],
        thickness: 18,
      },
    ],
    ball: { x: 255, y: 115, radius: 18, color: 'crimson' },
    cups: [{ x: 265, y: 495, radius: 45, type: 'win' }],
    solutionOrder: [2, 1],
    hintText: 'Pull the lower red pin first so the bottom ramp tilts toward the cup, then pull the top brass pin!',
  },

  // =========================================================================
  // LEVEL 4: Hazard Decoy
  // =========================================================================
  {
    id: 4,
    title: 'The Decoy Trap',
    subtitle: 'One pin drops the marble into the skull trap; the other guides it safely home.',
    timeLimit: 180,
    starThresholds: { threeStars: 30, twoStars: 70 },
    pins: [
      { id: 0, x: 290, y: 210, color: 'crimson', label: 'Trap Pin' },
      { id: 1, x: 510, y: 210, color: 'brass', label: 'Safe Pin' },
    ],
    planks: [
      // Center balance beam holding the marble
      {
        points: [
          [260, 210],
          [540, 210],
        ],
        pinIds: [0, 1],
        thickness: 22,
        variant: 'walnut',
      },
    ],
    staticBlocks: [
      // Left stopper (if right pin kept, tilts left into hazard)
      {
        points: [
          [350, 310],
          [375, 310],
        ],
        thickness: 18,
      },
      // Right stopper (if left pin kept, tilts right into win cup)
      {
        points: [
          [425, 310],
          [450, 310],
        ],
        thickness: 18,
      },
    ],
    ball: { x: 400, y: 175, radius: 18, color: 'crimson' },
    cups: [
      { x: 220, y: 465, radius: 44, type: 'hazard' },
      { x: 580, y: 465, radius: 44, type: 'win' },
    ],
    solutionOrder: [1],
    hintText: 'Avoid the left red pin! Pull the right brass pin so the walnut plank tilts right toward the green checkmark cup.',
  },

  // =========================================================================
  // LEVEL 5: The Drawbridge Drop
  // =========================================================================
  {
    id: 5,
    title: 'Drawbridge Chasm',
    subtitle: 'Drop the suspended bridge beam onto the lower trestle before tilting the launch shelf.',
    timeLimit: 165,
    starThresholds: { threeStars: 35, twoStars: 75 },
    pins: [
      { id: 0, x: 355, y: 180, color: 'brass', label: 'Bridge Left Pin' },
      { id: 1, x: 515, y: 230, color: 'brass', label: 'Bridge Right Pin' },
      { id: 2, x: 155, y: 185, color: 'wood', label: 'Launch Hinge' },
      { id: 3, x: 285, y: 185, color: 'crimson', label: 'Launch Release' },
    ],
    planks: [
      // Suspended bridge plank that drops onto two static support brackets when both pins 0 & 1 are pulled
      {
        points: [
          [330, 172],
          [540, 238],
        ],
        pinIds: [0, 1],
        thickness: 22,
        variant: 'maple',
      },
      // Upper left launch shelf (tilts down onto the dropped bridge when pin 3 is pulled)
      {
        points: [
          [135, 185],
          [305, 185],
        ],
        pinIds: [2, 3],
        thickness: 20,
        variant: 'oak',
      },
    ],
    staticBlocks: [
      // Backstop
      {
        points: [
          [125, 130],
          [125, 195],
        ],
        thickness: 16,
      },
      // Launch shelf stopper
      {
        points: [
          [235, 248],
          [262, 248],
        ],
        thickness: 18,
      },
      // Left bridge catch bracket
      {
        points: [
          [335, 302],
          [368, 312],
        ],
        thickness: 18,
      },
      // Right bridge catch bracket + lip
      {
        points: [
          [495, 354],
          [530, 365],
        ],
        thickness: 18,
      },
      {
        points: [
          [548, 340],
          [548, 368],
        ],
        thickness: 14,
      },
    ],
    ball: { x: 185, y: 150, radius: 18, color: 'crimson' },
    cups: [
      { x: 390, y: 495, radius: 42, type: 'hazard' },
      { x: 615, y: 475, radius: 46, type: 'win' },
    ],
    solutionOrder: [0, 1, 3],
    hintText: 'First pull BOTH brass pins holding the middle bridge so it drops onto the lower brackets. Then pull the red launch pin!',
  },

  // =========================================================================
  // LEVEL 6: Pendulum Diverter
  // =========================================================================
  {
    id: 6,
    title: 'Pendulum Diverter',
    subtitle: 'Tilt the center diverter plank left to bypass the hazard barrel below.',
    timeLimit: 165,
    starThresholds: { threeStars: 35, twoStars: 75 },
    pins: [
      { id: 0, x: 400, y: 140, color: 'brass', label: 'Top Release' },
      { id: 1, x: 310, y: 285, color: 'crimson', label: 'Diverter Left' },
      { id: 2, x: 490, y: 285, color: 'wood', label: 'Diverter Right' },
      { id: 3, x: 255, y: 395, color: 'brass', label: 'Lower Gate' },
      { id: 4, x: 165, y: 395, color: 'wood', label: 'Lower Gate Hinge' },
    ],
    planks: [
      // Top small gate holding ball in funnel
      {
        points: [
          [355, 140],
          [445, 140],
        ],
        pinIds: [0],
        thickness: 18,
        variant: 'maple',
      },
      // Center diverter plank
      {
        points: [
          [285, 285],
          [515, 285],
        ],
        pinIds: [1, 2],
        thickness: 22,
        variant: 'oak',
      },
      // Lower left guard plank over the win cup
      {
        points: [
          [150, 395],
          [275, 395],
        ],
        pinIds: [3, 4],
        thickness: 18,
        variant: 'walnut',
        isObstacle: true,
      },
    ],
    staticBlocks: [
      // Top funnel left wall
      {
        points: [
          [340, 75],
          [370, 130],
        ],
        thickness: 16,
      },
      // Top funnel right wall
      {
        points: [
          [460, 75],
          [430, 130],
        ],
        thickness: 16,
      },
      // Stopper for center diverter so it tilts down-left toward x=235
      {
        points: [
          [370, 360],
          [395, 360],
        ],
        thickness: 18,
      },
    ],
    ball: { x: 400, y: 95, radius: 18, color: 'crimson' },
    cups: [
      { x: 235, y: 495, radius: 45, type: 'win' },
      { x: 555, y: 485, radius: 44, type: 'hazard' },
    ],
    solutionOrder: [3, 1, 0],
    hintText: 'Clear the lower-left guard pin (3), pull the diverter’s left pin (1) so it slopes left, then pull the top pin (0)!',
  },

  // =========================================================================
  // LEVEL 7: Twin Marbles
  // =========================================================================
  {
    id: 7,
    title: 'Twin Marbles',
    subtitle: 'Both the crimson and golden workshop marbles must land in the goal barrel.',
    timeLimit: 165,
    starThresholds: { threeStars: 40, twoStars: 80 },
    pins: [
      { id: 0, x: 145, y: 155, color: 'wood', label: 'Left Hinge' },
      { id: 1, x: 285, y: 155, color: 'brass', label: 'Left Release' },
      { id: 2, x: 515, y: 155, color: 'brass', label: 'Right Release' },
      { id: 3, x: 655, y: 155, color: 'wood', label: 'Right Hinge' },
      { id: 4, x: 320, y: 340, color: 'wood', label: 'Funnel Hinge' },
      { id: 5, x: 480, y: 340, color: 'crimson', label: 'Funnel Latch' },
    ],
    planks: [
      // Left upper tilting launch shelf
      {
        points: [
          [125, 155],
          [305, 155],
        ],
        pinIds: [0, 1],
        thickness: 20,
        variant: 'maple',
      },
      // Right upper tilting launch shelf
      {
        points: [
          [495, 155],
          [675, 155],
        ],
        pinIds: [2, 3],
        thickness: 20,
        variant: 'maple',
      },
      // Center collector bridge (hinges down-right into the win cup when pin 5 is pulled)
      {
        points: [
          [295, 340],
          [505, 340],
        ],
        pinIds: [4, 5],
        thickness: 22,
        variant: 'oak',
      },
    ],
    staticBlocks: [
      // Left backstop
      {
        points: [
          [115, 105],
          [115, 165],
        ],
        thickness: 16,
      },
      // Right backstop
      {
        points: [
          [685, 105],
          [685, 165],
        ],
        thickness: 16,
      },
      // Stopper for left launch shelf
      {
        points: [
          [230, 225],
          [255, 225],
        ],
        thickness: 18,
      },
      // Stopper for right launch shelf
      {
        points: [
          [545, 225],
          [570, 225],
        ],
        thickness: 18,
      },
      // Stopper for center collector plank
      {
        points: [
          [400, 410],
          [425, 410],
        ],
        thickness: 18,
      },
    ],
    ball: { x: 175, y: 120, radius: 17, color: 'crimson' },
    extraBalls: [{ x: 625, y: 120, radius: 17, color: 'gold' }],
    cups: [
      { x: 235, y: 495, radius: 42, type: 'hazard' },
      { x: 555, y: 485, radius: 48, type: 'win' },
    ],
    solutionOrder: [5, 1, 2],
    hintText: 'First pull the lower red pin (5) so the center collector plank tilts toward the win barrel, then release both top brass pins (1 and 2)!',
  },

  // =========================================================================
  // LEVEL 8: The Precision Sluice
  // =========================================================================
  {
    id: 8,
    title: 'The Precision Sluice',
    subtitle: 'Thread the marble past two hazard barrels using sequential hinged chutes.',
    timeLimit: 150,
    starThresholds: { threeStars: 40, twoStars: 85 },
    pins: [
      { id: 0, x: 185, y: 145, color: 'wood', label: 'Chute 1 Hinge' },
      { id: 1, x: 355, y: 145, color: 'brass', label: 'Chute 1 Release' },
      { id: 2, x: 345, y: 295, color: 'wood', label: 'Chute 2 Hinge' },
      { id: 3, x: 525, y: 295, color: 'brass', label: 'Chute 2 Latch' },
      { id: 4, x: 565, y: 390, color: 'crimson', label: 'Final Gate' },
    ],
    planks: [
      // Chute 1
      {
        points: [
          [165, 145],
          [380, 145],
        ],
        pinIds: [0, 1],
        thickness: 20,
        variant: 'oak',
      },
      // Chute 2
      {
        points: [
          [325, 295],
          [550, 295],
        ],
        pinIds: [2, 3],
        thickness: 20,
        variant: 'maple',
      },
      // Blocking gate before win cup
      {
        points: [
          [565, 325],
          [565, 405],
        ],
        pinIds: [4],
        thickness: 18,
        variant: 'walnut',
        isObstacle: true,
      },
    ],
    staticBlocks: [
      // Left wall
      {
        points: [
          [155, 95],
          [155, 155],
        ],
        thickness: 16,
      },
      // Stopper 1
      {
        points: [
          [290, 225],
          [315, 225],
        ],
        thickness: 18,
      },
      // Stopper 2
      {
        points: [
          [455, 375],
          [480, 375],
        ],
        thickness: 18,
      },
    ],
    ball: { x: 215, y: 112, radius: 18, color: 'crimson' },
    cups: [
      { x: 225, y: 485, radius: 42, type: 'hazard' },
      { x: 400, y: 485, radius: 42, type: 'hazard' },
      { x: 635, y: 485, radius: 45, type: 'win' },
    ],
    drillSockets: [{ x: 355, y: 145 }, { x: 525, y: 295 }],
    solutionOrder: [4, 3, 1],
    hintText: 'Work from bottom to top: pull the final red gate pin (4), then Chute 2’s brass pin (3), then Chute 1’s brass pin (1).',
  },

  // =========================================================================
  // LEVEL 9: Crossfire Workshop
  // =========================================================================
  {
    id: 9,
    title: 'Crossfire Workshop',
    subtitle: 'Clear the central cross-beam and pivot both ramps into the center basket.',
    timeLimit: 150,
    starThresholds: { threeStars: 45, twoStars: 90 },
    pins: [
      { id: 0, x: 180, y: 185, color: 'wood', label: 'Left Outer Hinge' },
      { id: 1, x: 340, y: 185, color: 'brass', label: 'Left Inner Latch' },
      { id: 2, x: 460, y: 185, color: 'brass', label: 'Right Inner Latch' },
      { id: 3, x: 620, y: 185, color: 'wood', label: 'Right Outer Hinge' },
      { id: 4, x: 235, y: 335, color: 'wood', label: 'Blocker Hinge' },
      { id: 5, x: 415, y: 335, color: 'crimson', label: 'Blocker Latch' },
    ],
    planks: [
      // Left upper shelf
      {
        points: [
          [160, 185],
          [360, 185],
        ],
        pinIds: [0, 1],
        thickness: 20,
        variant: 'oak',
      },
      // Right upper shelf
      {
        points: [
          [440, 185],
          [640, 185],
        ],
        pinIds: [2, 3],
        thickness: 20,
        variant: 'oak',
      },
      // Horizontal blocker plank over the center win cup
      {
        points: [
          [220, 335],
          [435, 335],
        ],
        pinIds: [4, 5],
        thickness: 20,
        variant: 'walnut',
        isObstacle: true,
      },
    ],
    staticBlocks: [
      // Left backstop
      {
        points: [
          [150, 130],
          [150, 195],
        ],
        thickness: 16,
      },
      // Right backstop
      {
        points: [
          [650, 130],
          [650, 195],
        ],
        thickness: 16,
      },
      // Left ramp stopper
      {
        points: [
          [275, 248],
          [300, 248],
        ],
        thickness: 18,
      },
      // Right ramp stopper
      {
        points: [
          [500, 248],
          [525, 248],
        ],
        thickness: 18,
      },
      // Center funnel guide lips above Win Cup
      {
        points: [
          [312, 385],
          [342, 435],
        ],
        thickness: 16,
      },
      {
        points: [
          [488, 385],
          [458, 435],
        ],
        thickness: 16,
      },
    ],
    ball: { x: 210, y: 150, radius: 17, color: 'crimson' },
    extraBalls: [{ x: 590, y: 150, radius: 17, color: 'cobalt' }],
    cups: [
      { x: 185, y: 485, radius: 42, type: 'hazard' },
      { x: 400, y: 485, radius: 48, type: 'win' },
      { x: 615, y: 485, radius: 42, type: 'hazard' },
    ],
    solutionOrder: [5, 1, 2],
    hintText: 'Unpin the red latch (pin 5) on the dark walnut blocker so it swings clear of the center funnel, then pull both inner brass pins (1 & 2)!',
  },

  // =========================================================================
  // LEVEL 10: Grand Master Contraption
  // =========================================================================
  {
    id: 10,
    title: 'Master Carpenter’s Finale',
    subtitle: 'Orchestrate a three-stage timber cascade across the entire workshop.',
    timeLimit: 150,
    starThresholds: { threeStars: 45, twoStars: 95 },
    pins: [
      { id: 0, x: 165, y: 130, color: 'wood', label: 'Top Launch Hinge' },
      { id: 1, x: 335, y: 130, color: 'brass', label: 'Top Launch Release' },
      { id: 2, x: 355, y: 215, color: 'brass', label: 'Bridge Left Bolt' },
      { id: 3, x: 505, y: 260, color: 'brass', label: 'Bridge Right Bolt' },
      { id: 4, x: 445, y: 390, color: 'crimson', label: 'Switchback Left Latch' },
      { id: 5, x: 625, y: 390, color: 'wood', label: 'Switchback Right Hinge' },
    ],
    planks: [
      // Top tilting launch shelf
      {
        points: [
          [145, 130],
          [360, 130],
        ],
        pinIds: [0, 1],
        thickness: 20,
        variant: 'oak',
      },
      // Middle drop-bridge
      {
        points: [
          [330, 208],
          [530, 268],
        ],
        pinIds: [2, 3],
        thickness: 20,
        variant: 'maple',
      },
      // Lower switchback plank
      {
        points: [
          [420, 390],
          [650, 390],
        ],
        pinIds: [4, 5],
        thickness: 22,
        variant: 'oak',
      },
    ],
    staticBlocks: [
      // Top backstop
      {
        points: [
          [135, 80],
          [135, 140],
        ],
        thickness: 16,
      },
      // Top launch shelf stopper
      {
        points: [
          [265, 195],
          [292, 195],
        ],
        thickness: 18,
      },
      // Catch bracket 1 for middle bridge
      {
        points: [
          [335, 265],
          [365, 275],
        ],
        thickness: 18,
      },
      // Catch bracket 2 + lip for middle bridge
      {
        points: [
          [485, 310],
          [518, 320],
        ],
        thickness: 18,
      },
      {
        points: [
          [536, 296],
          [536, 324],
        ],
        thickness: 14,
      },
      // Right rebound wall above lower switchback
      {
        points: [
          [660, 265],
          [660, 400],
        ],
        thickness: 18,
      },
      // Stopper for lower switchback
      {
        points: [
          [515, 455],
          [540, 455],
        ],
        thickness: 18,
      },
      // Guide backboard above win barrel
      {
        points: [
          [305, 420],
          [305, 465],
        ],
        thickness: 16,
      },
    ],
    ball: { x: 195, y: 95, radius: 17, color: 'crimson' },
    cups: [
      { x: 195, y: 500, radius: 42, type: 'hazard' },
      { x: 355, y: 500, radius: 46, type: 'win' },
      { x: 635, y: 500, radius: 42, type: 'hazard' },
    ],
    drillSockets: [{ x: 445, y: 390 }],
    solutionOrder: [2, 3, 4, 1],
    hintText: '1) Drop the middle maple bridge (pins 2 & 3). 2) Tilt the bottom oak ramp left (pin 4). 3) Release the top launch pin (pin 1)!',
  },
];
