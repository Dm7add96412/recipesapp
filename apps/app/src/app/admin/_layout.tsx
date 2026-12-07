import { Slot } from 'expo-router';
import { AdminGuard } from '../../components/AdminGuard';
import { AdminNav } from '../../components/admin/AdminNav';

export default function AdminLayout() {
  return <AdminGuard><AdminNav /><Slot /></AdminGuard>;
}
