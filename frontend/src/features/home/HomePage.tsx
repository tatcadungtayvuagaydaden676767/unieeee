import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight,
    BookOpenCheck,
    CalendarDays,
    ChartNoAxesColumn,
    ChevronDown,
    ClipboardList,
    GraduationCap,
    LogIn,
    Menu,
    Search,
    Sparkles,
    X,
} from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { portalFor } from '@/shared/auth/portal';
import { AcademyBrand } from '@/shared/ui/AcademyBrand';
import { useConversationContext } from '../student/tuat/conversation';
import { TuatToggle } from '../student/tuat/TuatPet';
import { Catalog } from './Catalog';
import campus from './campus.png';
import './home.css';

const services = [
    { href: '/student', icon: BookOpenCheck, name: 'Đăng ký tín chỉ' },
    { href: '/student/timetable', icon: CalendarDays, name: 'Thời khóa biểu' },
    { href: '/student/grades', icon: ChartNoAxesColumn, name: 'Kết quả học tập' },
    { href: '/student/survey', icon: ClipboardList, name: 'Khảo sát nguyện vọng' },
    { href: '/student/advisor', icon: Sparkles, name: 'Trợ lý AI' },
];

export default function HomePage() {
    const { session } = useAuth();
    const { enabled, toggle, setOpen, interact } = useConversationContext();
    function openGuide() {
        closeMenus();
        if (!enabled) toggle();
        interact();
        setOpen(true);
    }
    const [menu, setMenu] = useState(false);
    const [academic, setAcademic] = useState(false);
    const masthead = useRef<HTMLElement>(null);
    function closeMenus() {
        setMenu(false);
        setAcademic(false);
    }
    useEffect(() => {
        function outside(e: PointerEvent) {
            if (!masthead.current?.contains(e.target as Node)) closeMenus();
        }
        window.addEventListener('pointerdown', outside);
        return () => window.removeEventListener('pointerdown', outside);
    }, []);
    const destination = session ? portalFor(session.user.roles) : '/login';
    return (
        <div className="kma-home" id="top">
            <header
                ref={masthead}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') closeMenus();
                }}
            >
                <div className="utility">
                    <div className="home-width">
                        <div className="audience">
                            <GraduationCap size={19} />
                            <span>Dành cho</span>
                            <Link to="/student">Sinh viên</Link>
                            <Link to="/lecturer">Giảng viên</Link>
                            <Link to="/admin/academic">Phòng Đào tạo</Link>
                        </div>
                        <TuatToggle />
                    </div>
                </div>
                <div className="home-width home-nav">
                    <AcademyBrand />
                    <nav className={menu ? 'is-open' : ''} aria-label="Điều hướng chính">
                        <a href="#top" aria-current="page" onClick={closeMenus}>
                            Trang chủ
                        </a>
                        <div className="study-menu">
                            <button aria-expanded={academic} onClick={() => setAcademic(!academic)}>
                                Học vụ <ChevronDown size={16} />
                            </button>
                            {academic && (
                                <div className="study-links">
                                    {services.slice(0, 4).map(({ href, icon: Icon, name }) => (
                                        <Link key={href} to={href}>
                                            <Icon size={18} /> {name}
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                        <a href="#tra-cuu" onClick={closeMenus}>
                            Tra cứu học phần
                        </a>
                        {session ? (
                            <Link to="/student/advisor">Trợ lý AI</Link>
                        ) : (
                            <button onClick={openGuide}>Trợ lý AI</button>
                        )}
                    </nav>
                    <Link to={destination} className="sign-in">
                        {session ? (
                            <>
                                <GraduationCap size={19} /> Vào cổng
                            </>
                        ) : (
                            <>
                                <LogIn size={18} /> Đăng nhập
                            </>
                        )}
                    </Link>
                    <button
                        className="home-menu"
                        onClick={() => setMenu(!menu)}
                        aria-expanded={menu}
                        aria-label="Menu"
                    >
                        {menu ? <X /> : <Menu />}
                    </button>
                </div>
            </header>
            <main>
                <section className="campus-hero" aria-labelledby="campus-title">
                    <img
                        src={campus}
                        alt="Tòa giảng đường Học viện Kỹ thuật Mật mã giữa những tán cây"
                        fetchPriority="high"
                    />
                    <div className="home-width">
                        <div className="campus-kicker">Học viện Kỹ thuật Mật mã</div>
                        <h1 id="campus-title">
                            Cổng thông tin <span>học vụ</span>
                        </h1>
                        <p>
                            Đăng ký tín chỉ, tra cứu học phần và theo dõi quá trình học tập của bạn tại Học
                            viện.
                        </p>
                        <div className="campus-actions">
                            <Link to="/student">
                                Đăng ký tín chỉ <ArrowRight size={20} />
                            </Link>
                            <a href="#tra-cuu">
                                <Search size={19} />
                                Tra cứu học phần
                            </a>
                        </div>
                    </div>
                </section>
                <nav className="quick-links home-width" aria-label="Truy cập nhanh">
                    {services.map(({ href, icon: Icon, name }) =>
                        !session && href === '/student/advisor' ? (
                            <button onClick={openGuide} key={href}>
                                <Icon strokeWidth={1.65} />
                                {name}
                            </button>
                        ) : (
                            <Link key={href} to={href}>
                                <Icon strokeWidth={1.65} />
                                {name}
                            </Link>
                        ),
                    )}
                </nav>
                <Catalog />
            </main>
            <footer>
                <div className="home-width">
                    <AcademyBrand />
                    <a href="#top">Về đầu trang ↑</a>
                </div>
            </footer>
        </div>
    );
}
