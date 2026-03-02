import { MM_COLORS } from '../utils/constants';

const dimensions = [
  {
    id: 'candy-volcano',
    name: 'Candy Volcano',
    subtitle: 'Erupting with sweetness',
    description: 'Navigate through molten candy lava and erupting chocolate geysers',
    colors: [MM_COLORS.red, MM_COLORS.orange, MM_COLORS.yellow],
    colorNames: ['Red', 'Orange', 'Yellow'],
    orbCount: 6,
    background: {
      primary: '#1a0505',
      secondary: '#3d0c0c',
      accent: '#ff4500',
      particleColor: '#ff6b35',
    },
    portalGlow: '#ff4500',
    // AR world-space: meters from user origin
    portalPosition: [-1.0, 1.2, -2.5],
    portalRotation: [0, 0.2, 0],
  },
  {
    id: 'space-chocolate',
    name: 'Space Chocolate',
    subtitle: 'Cosmic cocoa expedition',
    description: 'Float through chocolate asteroids in a nebula of cocoa dust',
    colors: [MM_COLORS.brown, MM_COLORS.blue, MM_COLORS.purple],
    colorNames: ['Brown', 'Blue', 'Purple'],
    orbCount: 6,
    background: {
      primary: '#050510',
      secondary: '#0d0d2b',
      accent: '#7b68ee',
      particleColor: '#9370db',
    },
    portalGlow: '#7b68ee',
    portalPosition: [1.0, 1.0, -3.0],
    portalRotation: [0, -0.2, 0],
  },
  {
    id: 'rainbow-factory',
    name: 'Rainbow Factory',
    subtitle: 'Where colors are born',
    description: 'Collect energy from the rainbow production line',
    colors: [MM_COLORS.green, MM_COLORS.teal, MM_COLORS.pink],
    colorNames: ['Green', 'Teal', 'Pink'],
    orbCount: 6,
    background: {
      primary: '#0a0520',
      secondary: '#15103a',
      accent: '#00ff88',
      particleColor: '#ff69b4',
    },
    portalGlow: '#00ff88',
    portalPosition: [0.0, 1.5, -2.0],
    portalRotation: [0, 0, 0],
  },
];

export default dimensions;
