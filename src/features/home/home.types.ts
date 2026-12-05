import type { SharedValue } from 'react-native-reanimated';
import type { GoalTag } from '@api/types';

/** Window-space rectangle of the search pill, used as the Search screen's morph origin. */
export interface SearchOriginRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HomeHeaderProps {
  scrollY: SharedValue<number>;
  /** Unread inbox items — drives the dot on the bell. */
  notificationCount?: number;
  onPressLocation?: () => void;
  onPressSearch?: (origin: SearchOriginRect) => void;
  onPressNotifications?: () => void;
  onPressReferral?: () => void;
  /** Reports the expanded header height so the feed can start below it. */
  onExpandedHeight?: (height: number) => void;
}

export interface GoalFilterState {
  goalTags: GoalTag[];
  category?: string;
}
