import { Dimensions, useWindowDimensions } from 'react-native';

const BASE_WIDTH = 390;
const BASE_HEIGHT = 844;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Non-hook scaling for StyleSheet-level use (uses the window at module load / call time). */
export const scale = (size: number): number => {
    const { width } = Dimensions.get('window');
    return Math.round(size * clamp(width / BASE_WIDTH, 0.85, 1.2));
};

export const vScale = (size: number): number => {
    const { height } = Dimensions.get('window');
    return Math.round(size * clamp(height / BASE_HEIGHT, 0.85, 1.15));
};

/** Reactive responsive helpers (re-renders on rotation / split-screen / font changes). */
export const useResponsive = () => {
    const { width, height } = useWindowDimensions();
    const wf = clamp(width / BASE_WIDTH, 0.85, 1.2);
    const hf = clamp(height / BASE_HEIGHT, 0.85, 1.15);
    return {
        width,
        height,
        isSmall: width < 360,
        isShort: height < 700,
        isLarge: width >= 412,
        scale: (size: number) => Math.round(size * wf),
        vScale: (size: number) => Math.round(size * hf),
    };
};
