import { Link, useLocation } from 'react-router-dom';
import { AcademyBrand } from '@/shared/ui/AcademyBrand';
import { portalFor, RETURN_PATH } from '@/shared/auth/portal';
import { DemoAccountsPanel } from '@/features/auth/DemoAccountsPanel';
import { useAuth } from '@/shared/auth/AuthContext';
import { getDemoMode } from '@/shared/lib/env';

export default function LoginPage() {
    const { isAuthenticated, session, authNotice, clearAuthNotice, login, switchDemoAccount, logout } =
        useAuth();
    const demoMode = getDemoMode();
    const { state } = useLocation();
    const target = state?.from;
    function signIn() {
        sessionStorage.removeItem(RETURN_PATH);
        if (target?.pathname) {
            sessionStorage.setItem(RETURN_PATH, target.pathname + (target.search || ''));
        }
        void login();
    }

    return (
        <main className="auth-page">
            <div className="auth-container">
                <section className="auth-card">
                    <AcademyBrand />
                    <div>
                        <h1>Đăng nhập cổng học vụ</h1>
                        <p className="page-subtitle">
                            Sử dụng tài khoản do Học viện cấp để truy cập các dịch vụ học vụ của bạn.
                        </p>
                    </div>
                    {authNotice ? (
                        <div className="notice-banner notice-banner-warn" role="status" aria-live="polite">
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '0.75rem',
                                }}
                            >
                                <span>{authNotice}</span>
                                <button type="button" className="btn btn-sm" onClick={clearAuthNotice}>
                                    Đóng
                                </button>
                            </div>
                        </div>
                    ) : null}

                    {isAuthenticated && session ? (
                        <div className="notice-banner">
                            <p style={{ marginBottom: '0.75rem' }}>
                                Bạn đang đăng nhập với tài khoản{' '}
                                <strong className="mono">{session.user.username}</strong>.
                            </p>
                            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                                <Link to={portalFor(session.user.roles)} className="btn btn-primary">
                                    Vào cổng làm việc của bạn
                                </Link>
                                <button type="button" className="btn" onClick={logout}>
                                    Đăng xuất
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div
                            style={{
                                display: 'flex',
                                gap: '0.75rem',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                            }}
                        >
                            <button type="button" className="btn btn-primary" onClick={signIn}>
                                Đăng nhập qua Keycloak
                            </button>
                            <span className="text-muted" style={{ fontSize: '0.86rem' }}>
                                Quên mật khẩu? Hãy liên hệ Phòng Đào tạo để được hỗ trợ.
                            </span>
                        </div>
                    )}
                    <Link to="/">← Về trang chủ</Link>
                </section>

                {demoMode ? (
                    <DemoAccountsPanel
                        onSelectAccount={(username) => {
                            void switchDemoAccount(username);
                        }}
                    />
                ) : null}
            </div>
        </main>
    );
}
