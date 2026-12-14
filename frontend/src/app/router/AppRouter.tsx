import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { BaseLayout } from '@/app/layouts/BaseLayout';
import { TuatProvider } from '@/features/student/tuat/TuatProvider';
import { TuatPet } from '@/features/student/tuat/TuatPet';
import HomePage from '@/features/home/HomePage';
import { RoleGuard } from '@/shared/auth/RoleGuard';
import { LoadingFallback } from '@/shared/ui/LoadingFallback';

const LoginPage = lazy(() => import('@/features/auth/LoginPage'));
const AuthCallbackPage = lazy(() => import('@/features/auth/AuthCallbackPage'));
const StudentRoutes = lazy(() => import('@/features/student/StudentRoutes'));
const LecturerRoutes = lazy(() => import('@/features/lecturer/LecturerRoutes'));
const AdminRoutes = lazy(() => import('@/features/admin/AdminRoutes'));

export function AppRouter() {
    return (
        <Suspense fallback={<LoadingFallback />}>
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/oidc/callback" element={<AuthCallbackPage />} />

                <Route
                    element={
                        <TuatProvider>
                            <Outlet />
                            <TuatPet />
                        </TuatProvider>
                    }
                >
                    <Route path="/" element={<HomePage />} />
                    <Route element={<BaseLayout />}>
                        <Route element={<RoleGuard allowedRoles={['STUDENT']} />}>
                            <Route path="/student/*" element={<StudentRoutes />} />
                        </Route>

                        <Route element={<RoleGuard allowedRoles={['LECTURER']} />}>
                            <Route path="/lecturer/*" element={<LecturerRoutes />} />
                        </Route>

                        <Route element={<RoleGuard allowedRoles={['ACADEMIC_ADMIN']} />}>
                            <Route path="/admin/*" element={<AdminRoutes />} />
                        </Route>
                    </Route>
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    );
}
