import { render, screen, fireEvent } from '@testing-library/react-native';
import { PortalHost } from '@rn-primitives/portal';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Drawer, DrawerClose, DrawerContent, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';

it('drawer opens from its trigger and closes with DrawerClose', async () => {
  await render(
    <>
      <Drawer>
        <DrawerTrigger asChild><Button><Text>Open</Text></Button></DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Equipment</DrawerTitle>
          <DrawerClose asChild><Button><Text>Done</Text></Button></DrawerClose>
        </DrawerContent>
      </Drawer>
      <PortalHost />
    </>,
  );
  expect(screen.queryByText('Equipment')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Open' }));
  expect(screen.getByText('Equipment')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByText('Equipment')).toBeNull();
});
