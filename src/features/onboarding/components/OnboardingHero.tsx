import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { CalendarCheck, Heart, Play, Salad, ShieldCheck, ShoppingBag } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import AppGradient from '@components/AppGradient';
import { primary } from '@app/theme/palette';

export type OnboardingHeroKind = 'bhoju' | 'feed' | 'plans';

const BHOJU = require('../../../../assets/images/bhoju.png');
const PHOTO = {
    thali: require('../../../../assets/images/photos/thali.jpg'),
    curry: require('../../../../assets/images/photos/curry.jpg'),
    bowl: require('../../../../assets/images/photos/bowl.jpg'),
    south: require('../../../../assets/images/photos/south.jpg'),
    breakfast: require('../../../../assets/images/photos/breakfast.jpg'),
    snacks: require('../../../../assets/images/photos/snacks.jpg'),
};

/** Gentle idle bob so the 3D mascot feels alive. */
const Float = ({ children, amplitude = 8, duration = 1800, style }: { children: React.ReactNode; amplitude?: number; duration?: number; style?: object }) => {
    const y = useSharedValue(0);
    useEffect(() => {
        y.value = withRepeat(
            withSequence(
                withTiming(-amplitude, { duration, easing: Easing.inOut(Easing.quad) }),
                withTiming(0, { duration, easing: Easing.inOut(Easing.quad) }),
            ),
            -1,
        );
    }, [amplitude, duration, y]);
    const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
    return <Animated.View style={[style, anim]}>{children}</Animated.View>;
};

const Bubble = ({ source, size, style }: { source: number; size: number; style: object }) => (
    <Float amplitude={5} duration={2200} style={[styles.bubbleWrap, style]}>
        <Image source={source} style={{ width: size, height: size, borderRadius: size / 2 }} />
    </Float>
);

const BhojuMascot = ({ size }: { size: number }) => (
    <View style={{ width: size, alignItems: 'center' }}>
        <Float>
            <Image source={BHOJU} style={{ width: size, height: size }} resizeMode="contain" />
        </Float>
        <View style={[styles.groundShadow, { width: size * 0.62 }]} />
    </View>
);

const HeroBhoju = () => (
    <View style={styles.stage}>
        <Bubble source={PHOTO.thali} size={78} style={{ top: 4, left: 14 }} />
        <Bubble source={PHOTO.curry} size={64} style={{ top: 84, right: 10 }} />
        <Bubble source={PHOTO.bowl} size={56} style={{ bottom: 44, left: 6 }} />
        <View style={styles.pill}>
            <ShieldCheck size={14} color={primary[600]} strokeWidth={2.6} />
            <Text style={styles.pillText}>Verified kitchens</Text>
        </View>
        <BhojuMascot size={230} />
    </View>
);

const HeroFeed = () => (
    <View style={styles.stage}>
        <View style={[styles.phone, styles.phoneBack]}>
            <Image source={PHOTO.thali} style={styles.phoneImg} />
        </View>
        <View style={[styles.phone, styles.phoneFront]}>
            <Image source={PHOTO.south} style={styles.phoneImg} />
            <AppGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} direction="vertical" style={styles.phoneScrim} />
            <View style={styles.playBadge}>
                <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
            </View>
            <View style={styles.actionsCol}>
                <View style={styles.actionDot}><Heart size={15} color="#FFFFFF" fill="#FFFFFF" /></View>
            </View>
            <View style={styles.orderPill}>
                <ShoppingBag size={13} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.orderPillText}>Order now</Text>
            </View>
        </View>
        <View style={styles.bhojuCorner}>
            <Float amplitude={6}>
                <Image source={BHOJU} style={{ width: 118, height: 118 }} resizeMode="contain" />
            </Float>
        </View>
    </View>
);

const HeroPlans = () => (
    <View style={styles.stage}>
        <View style={[styles.card, styles.cardPlan]}>
            <Image source={PHOTO.breakfast} style={styles.cardImg} />
            <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                    <CalendarCheck size={16} color={primary[600]} strokeWidth={2.4} />
                    <Text style={styles.cardTitle}>Daily meal plan</Text>
                </View>
                <View style={styles.chipRow}>
                    {['Breakfast', 'Lunch', 'Dinner'].map((t) => (
                        <View key={t} style={styles.chip}><Text style={styles.chipText}>{t}</Text></View>
                    ))}
                </View>
            </View>
        </View>
        <View style={[styles.card, styles.cardFit]}>
            <Image source={PHOTO.bowl} style={styles.cardImg} />
            <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                    <Salad size={16} color={primary[600]} strokeWidth={2.4} />
                    <Text style={styles.cardTitle}>Bhoj Fit</Text>
                </View>
                <View style={styles.chipRow}>
                    {['Lose fat', 'Build muscle', 'Eat clean'].map((t) => (
                        <View key={t} style={styles.chip}><Text style={styles.chipText}>{t}</Text></View>
                    ))}
                </View>
            </View>
        </View>
        <View style={styles.bhojuBottom}>
            <Float amplitude={6}>
                <Image source={BHOJU} style={{ width: 104, height: 104 }} resizeMode="contain" />
            </Float>
        </View>
    </View>
);

const STAGE_W = 300;
const STAGE_H = 320;

const OnboardingHero = ({ kind }: { kind: OnboardingHeroKind }) => {
    const [box, setBox] = useState({ w: 0, h: 0 });
    // Shrink the fixed-size illustration to whatever space the hero has (short / narrow phones).
    const k = box.h > 0 ? Math.max(0.45, Math.min(1.1, (box.h - 56) / STAGE_H, (box.w - 8) / STAGE_W)) : 1;
    return (
    <View
        style={styles.root}
        onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
        <AppGradient colors={[primary[400], primary[600], primary[900]]} direction="vertical" style={StyleSheet.absoluteFill} />
        <View style={[styles.glow, { width: 360, height: 360, top: -120, right: -120 }]} />
        <View style={[styles.glow, { width: 260, height: 260, bottom: -60, left: -90 }]} />
        <View style={{ transform: [{ scale: k }] }}>
            {kind === 'bhoju' ? <HeroBhoju /> : kind === 'feed' ? <HeroFeed /> : <HeroPlans />}
        </View>
    </View>
    );
};

const SHADOW = { shadowColor: '#06120C', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.28, shadowRadius: 16, elevation: 10 };

const styles = StyleSheet.create({
    root: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    glow: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.09)' },
    stage: { width: 300, height: 320, alignItems: 'center', justifyContent: 'center' },
    bubbleWrap: { position: 'absolute', borderRadius: 999, borderWidth: 3, borderColor: '#FFFFFF', overflow: 'hidden', ...SHADOW },
    groundShadow: { height: 14, borderRadius: 999, backgroundColor: 'rgba(6,18,12,0.28)', marginTop: -14 },
    pill: {
        position: 'absolute', top: 40, right: 0, flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#FFFFFF', ...SHADOW,
    },
    pillText: { fontSize: 12, fontWeight: '800', color: primary[800] },

    phone: { position: 'absolute', width: 178, height: 292, borderRadius: 30, borderWidth: 6, borderColor: '#0D1E19', overflow: 'hidden', backgroundColor: '#0D1E19', ...SHADOW },
    phoneBack: { transform: [{ rotate: '9deg' }, { translateX: 70 }, { scale: 0.88 }], opacity: 0.85 },
    phoneFront: { transform: [{ rotate: '-5deg' }, { translateX: -12 }] },
    phoneImg: { width: '100%', height: '100%' },
    phoneScrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
    playBadge: {
        position: 'absolute', top: '40%', alignSelf: 'center', width: 52, height: 52, borderRadius: 26,
        backgroundColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center', paddingLeft: 3,
    },
    actionsCol: { position: 'absolute', right: 10, bottom: 70 },
    actionDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
    orderPill: {
        position: 'absolute', left: 12, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: primary[600],
    },
    orderPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
    bhojuCorner: { position: 'absolute', right: -6, bottom: -8 },

    card: { position: 'absolute', width: 250, flexDirection: 'row', alignItems: 'center', padding: 10, gap: 12, borderRadius: 22, backgroundColor: '#FFFFFF', ...SHADOW },
    cardPlan: { top: 14, left: 0, transform: [{ rotate: '-4deg' }] },
    cardFit: { top: 128, right: 0, transform: [{ rotate: '3deg' }] },
    cardImg: { width: 64, height: 64, borderRadius: 16 },
    cardBody: { flex: 1, gap: 8 },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    cardTitle: { fontSize: 14, fontWeight: '800', color: '#0D1E19' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
    chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: primary[50] },
    chipText: { fontSize: 10.5, fontWeight: '700', color: primary[700] },
    bhojuBottom: { position: 'absolute', bottom: -6, left: 70 },
});

export default OnboardingHero;
