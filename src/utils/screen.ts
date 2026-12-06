import { Dimensions } from 'react-native';

/** Window size read once at module load (rotation is locked to portrait). */
export const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
