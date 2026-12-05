import { View, Text, StyleSheet, Pressable } from 'react-native';
import React, { useMemo } from 'react';
import { ArrowRight, Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import PressableScale from '@animations/PressableScale';
import { useTheme } from '@app/theme/useTheme';
import OnboardingHero, { OnboardingHeroKind } from './OnboardingHero';

export interface OnboardingItem {
    id: string;
    hero: OnboardingHeroKind;
    eyebrow: string;
    title: string;
    description: string;
    /** Three very short feature bullets. */
    points: string[];
    ctaLabel: string;
}

interface OnboardingSlideProps {
    item: OnboardingItem;
    itemIndex: number;
    currentIndex: number;
    totalSlides: number;
    isActive: boolean;
    onPrimaryPress: () => void;
    onBackPress: () => void;
    onSkipPress?: () => void;
}

const OnboardingSlide = ({ item, itemIndex, totalSlides, onPrimaryPress, onBackPress, onSkipPress }: OnboardingSlideProps) => {
    const theme = useTheme();
    const styles = useMemo(() => createStyles(theme), [theme]);
    const insets = useSafeAreaInsets();
    const isLast = itemIndex === totalSlides - 1;

    return (
        <View style={styles.container}>
            <Animated.View key={`${item.id}-hero`} entering={FadeIn.duration(350)} style={styles.hero}>
                <OnboardingHero kind={item.hero} />
            </Animated.View>

            <View style={[styles.topBar, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
                <Text style={styles.logo}>FreshBhoj</Text>
                {!isLast ? (
                    <Pressable onPress={onSkipPress} hitSlop={12} accessibilityRole="button" accessibilityLabel="Skip">
                        <Text style={styles.skip}>Skip</Text>
                    </Pressable>
                ) : null}
            </View>

            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
                <Animated.View key={`${item.id}-copy`} entering={FadeInDown.duration(380)}>
                    <View style={styles.eyebrowPill}>
                        <Text style={styles.eyebrowText}>{item.eyebrow}</Text>
                    </View>
                    <Text style={styles.title}>{item.title}</Text>
                    <Text style={styles.description}>{item.description}</Text>
                    <View style={styles.points}>
                        {item.points.map((p) => (
                            <View key={p} style={styles.point}>
                                <View style={styles.tick}><Check size={11} color="#FFFFFF" strokeWidth={3.4} /></View>
                                <Text style={styles.pointText}>{p}</Text>
                            </View>
                        ))}
                    </View>
                </Animated.View>

                <View style={styles.footer}>
                    <View style={styles.dots}>
                        {Array.from({ length: totalSlides }).map((_, i) => (
                            <View key={i} style={[styles.dot, i === itemIndex ? styles.dotActive : null]} />
                        ))}
                    </View>
                    <View style={styles.actions}>
                        {itemIndex > 0 ? (
                            <Pressable onPress={onBackPress} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
                                <Text style={styles.back}>Back</Text>
                            </Pressable>
                        ) : (
                            <View />
                        )}
                        <PressableScale onPress={onPrimaryPress} scaleTo={0.97} accessibilityRole="button" style={styles.cta}>
                            <Text style={styles.ctaText}>{item.ctaLabel}</Text>
                            <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.6} />
                        </PressableScale>
                    </View>
                </View>
            </View>
        </View>
    );
};

const createStyles = (theme: ReturnType<typeof useTheme>) => StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    hero: { flex: 1 },
    topBar: {
        position: 'absolute', top: 0, left: 0, right: 0,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24,
    },
    logo: {
        fontFamily: theme.typography.fontFamilies.medievalSharp,
        fontSize: 30, color: '#FFFFFF',
        textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 8,
    },
    skip: { color: 'rgba(255,255,255,0.95)', fontSize: 15, fontWeight: '700' },
    sheet: {
        marginTop: -28,
        borderTopLeftRadius: 32, borderTopRightRadius: 32,
        backgroundColor: theme.colors.background,
        paddingHorizontal: 24, paddingTop: 22,
    },
    eyebrowPill: {
        alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999,
        backgroundColor: theme.colors.surface.brandWash, marginBottom: 10,
    },
    eyebrowText: { color: theme.colors.text.brand, fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
    title: { color: theme.colors.text.primary, fontSize: 27, lineHeight: 33, fontWeight: '800', letterSpacing: -0.5 },
    description: { color: theme.colors.text.secondary, fontSize: 15, lineHeight: 22, marginTop: 8 },
    points: { marginTop: 14, gap: 8 },
    point: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    tick: { width: 18, height: 18, borderRadius: 9, backgroundColor: theme.colors.primary[600], alignItems: 'center', justifyContent: 'center' },
    pointText: { color: theme.colors.text.primary, fontSize: 14, fontWeight: '600' },
    footer: { marginTop: 20, gap: 16 },
    dots: { flexDirection: 'row', gap: 6 },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.borders.subtle },
    dotActive: { width: 26, backgroundColor: theme.colors.primary[600] },
    actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    back: { color: theme.colors.text.secondary, fontSize: 15, fontWeight: '700', paddingVertical: 12 },
    cta: {
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 28, height: 56, borderRadius: 28,
        backgroundColor: theme.colors.primary[600],
    },
    ctaText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
});

export default OnboardingSlide;
