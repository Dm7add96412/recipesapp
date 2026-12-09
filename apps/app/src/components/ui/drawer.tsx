// Drawer: a panel that slides up from the bottom of the screen (shadcn's Drawer API).
// React Native Reusables has no drawer, so this is ours, built on the same dialog primitive as
// ui/dialog: focus handling, Escape and tapping outside to close come from there.
import { NativeOnlyAnimatedView } from '@/components/ui/native-only-animated-view';
import { cn } from '@/lib/utils';
import * as DialogPrimitive from '@rn-primitives/dialog';
import * as React from 'react';
import { Platform, ScrollView, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import { FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';

const Drawer = DialogPrimitive.Root;
const DrawerTrigger = DialogPrimitive.Trigger;
const DrawerPortal = DialogPrimitive.Portal;
const DrawerClose = DialogPrimitive.Close;

const FullWindowOverlay = Platform.OS === 'ios' ? RNFullWindowOverlay : React.Fragment;

function DrawerOverlay({ children }: { children?: React.ReactNode }) {
  const { onOpenChange } = DialogPrimitive.useRootContext();
  const onOverlayPress = (event: GestureResponderEvent) => {
    if (event.target === event.currentTarget && !event.isDefaultPrevented()) onOpenChange(false);
  };
  return (
    <FullWindowOverlay>
      <DialogPrimitive.Overlay
        className={cn(
          'absolute bottom-0 left-0 right-0 top-0 flex justify-end bg-black/50',
          Platform.select({ web: 'animate-in fade-in-0 fixed cursor-default [&>*]:cursor-auto' }),
        )}
        onPress={Platform.select({ web: onOverlayPress, native: () => onOpenChange(false) })}
        asChild={Platform.OS !== 'web'}>
        <NativeOnlyAnimatedView
          entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          as="Pressable">
          <NativeOnlyAnimatedView
            entering={SlideInDown.duration(250).reduceMotion(ReduceMotion.System)}
            exiting={SlideOutDown.duration(200).reduceMotion(ReduceMotion.System)}>
            <>{children}</>
          </NativeOnlyAnimatedView>
        </NativeOnlyAnimatedView>
      </DialogPrimitive.Overlay>
    </FullWindowOverlay>
  );
}

function DrawerContent({
  className, portalHost, children, ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { portalHost?: string }) {
  return (
    <DrawerPortal hostName={portalHost}>
      <DrawerOverlay>
        <DialogPrimitive.Content
          className={cn(
            'bg-popover border-border z-50 max-h-[85vh] w-full rounded-t-2xl border-t px-4 pb-6 pt-3 shadow-lg shadow-black/10',
            Platform.select({ web: 'animate-in slide-in-from-bottom duration-300' }),
            className,
          )}
          // On a phone, focusing the first field on open would pop the keyboard up over the drawer.
          // Keep focus off the inputs until the person taps one. (Web only; native ignores it.)
          onOpenAutoFocus={(e: Event) => e.preventDefault()}
          aria-describedby={undefined}
          {...props}>
          <View className="bg-border mx-auto mb-3 h-1.5 w-12 rounded-full" />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4">
            {children}
          </ScrollView>
        </DialogPrimitive.Content>
      </DrawerOverlay>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }: ViewProps) {
  return <View className={cn('flex flex-col gap-1.5', className)} {...props} />;
}

function DrawerFooter({ className, ...props }: ViewProps) {
  return <View className={cn('mt-2 flex flex-col gap-2', className)} {...props} />;
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-foreground text-lg font-semibold leading-none', className)} {...props} />;
}

function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-muted-foreground text-sm', className)} {...props} />;
}

export { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger };
