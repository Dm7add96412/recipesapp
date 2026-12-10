import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal } from '@rn-primitives/portal';
import { colors } from '../theme';

/** Name of the host the root layout keeps below the scrolling page. */
export const SCREEN_FOOTER_HOST = 'screen-footer';

/**
 * A form's action buttons (and its save errors) in a full-width bar fixed to the bottom of the screen, like
 * the header at the top. The bar sits below the scrolling page, so it never covers it. The content lines
 * up with the page frame's text column.
 */
export function ScreenFooter({ children }: { children: ReactNode }) {
  return (
    <Portal name="screen-footer-content" hostName={SCREEN_FOOTER_HOST}>
      <View testID="floating-actions" style={styles.bar}>
        <View style={styles.inner}>{children}</View>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 10, paddingHorizontal: 12,
    ...({ boxShadow: '0 -2px 10px rgba(59,42,26,0.10)' } as object),
  },
  // 820 and 25 match PageFrame: its max width, and borders + padding up to the text column.
  inner: { width: '100%', maxWidth: 820, alignSelf: 'center', paddingHorizontal: 25, gap: 8 },
});
