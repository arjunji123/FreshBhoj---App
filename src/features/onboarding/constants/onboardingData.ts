import type { OnboardingItem } from '../components/OnboardingSlide';

/** Three short slides: meet Bhoju, the reel feed, then plans + Bhoj Fit. */
export const onboardingData: OnboardingItem[] = [
    {
        id: '1',
        hero: 'bhoju',
        eyebrow: 'Hi, I am Bhoju',
        title: 'Home-cooked food, from kitchens near you.',
        description: 'I help you find fresh meals made by verified home kitchens.',
        points: ['Verified kitchens', 'Fresh and home-style', 'Ask Bhoju anything'],
        ctaLabel: 'Next',
    },
    {
        id: '2',
        hero: 'feed',
        eyebrow: 'Bhoj Feed',
        title: 'Watch it cook. Then order it.',
        description: 'Scroll short reels from real kitchens and order in one tap.',
        points: ['Real reels', 'One-tap order', 'Live order tracking'],
        ctaLabel: 'Next',
    },
    {
        id: '3',
        hero: 'plans',
        eyebrow: 'Meal Plans and Bhoj Fit',
        title: 'Eat well every day, without thinking.',
        description: 'Subscribe to daily meals, or pick dishes that match your fitness goal.',
        points: ['Daily meal plans', 'Pause or cancel anytime', 'Bhoj Fit goals'],
        ctaLabel: 'Get Started',
    },
];
