import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, RotateCw } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { useApiClient } from '@/shared/api/useApiClient';
import type { CourseResponse, CourseSectionSummaryResponse } from '@/shared/lib/types';
import { createStudentApi } from '../student/studentApi';
import { pickDefaultTermId } from '../student/studentHelpers';
import { normalize, publicCourses, openSections } from './publicCatalog';

type Row = CourseResponse | CourseSectionSummaryResponse;
const perPage = 6;
const publicTerm = import.meta.env.VITE_PUBLIC_TERM_ID as string | undefined;

export function Catalog() {
    const { session } = useAuth();
    const client = useApiClient();
    const [sections, setSections] = useState(false);
    const [query, setQuery] = useState('');
    const [rows, setRows] = useState<Row[]>();
    const [termName, setTermName] = useState('');
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);
    const [limit, setLimit] = useState(perPage);
    const needsLogin = sections && !publicTerm && !session;

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        async function load() {
            if (!sections) return publicCourses(signal);
            let term = publicTerm;
            if (!term && session) {
                const terms = await createStudentApi(client).getAcademicTerms();
                term = pickDefaultTermId(terms, ['REGISTRATION_OPEN', 'SECTION_FINALIZED', 'SURVEY_OPEN']);
                if (!signal.aborted) setTermName(terms.find((t) => t.id === term)?.name ?? '');
            }
            return term ? openSections(term, signal) : [];
        }
        setFailed(false);
        setRows(undefined);
        setTermName('');
        if (!needsLogin)
            load()
                .then((data) => {
                    if (!signal.aborted) setRows(data);
                })
                .catch(() => {
                    if (!signal.aborted) setFailed(true);
                });
        return () => controller.abort();
    }, [sections, needsLogin, client, session, retry]);

    const filtered = rows?.filter((r) =>
        normalize(
            'sectionCode' in r
                ? [r.sectionCode, r.courseName, r.courseCode].join(' ')
                : [r.code, r.name, r.departmentCode].join(' '),
        ).includes(normalize(query)),
    );

    return (
        <section id="tra-cuu" className="lookup" aria-labelledby="lookup-title">
            <div className="home-width">
                <div className="lookup-heading">
                    <h2 id="lookup-title">Tra cứu học phần</h2>
                    <div className="lookup-tabs">
                        {['Danh mục môn học', 'Lớp đang mở'].map((title, i) => (
                            <button
                                key={title}
                                aria-pressed={sections === Boolean(i)}
                                onClick={() => {
                                    setSections(Boolean(i));
                                    setLimit(perPage);
                                    setQuery('');
                                }}
                            >
                                {title}
                            </button>
                        ))}
                    </div>
                </div>
                {!needsLogin && (
                    <label className="lookup-field">
                        <Search size={22} />
                        <input
                            type="search"
                            aria-label="Tìm học phần"
                            value={query}
                            placeholder={
                                sections
                                    ? 'Nhập tên môn, mã môn hoặc mã lớp'
                                    : 'Nhập tên môn học, mã môn hoặc mã bộ môn'
                            }
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setLimit(perPage);
                            }}
                        />
                        {filtered && <small>{filtered.length} kết quả</small>}
                    </label>
                )}
                <div className="lookup-list" aria-live="polite">
                    {needsLogin ? (
                        <p>
                            Đăng nhập để xem lớp đang mở theo học kỳ của bạn.{' '}
                            <Link to="/login">Đăng nhập →</Link>
                        </p>
                    ) : failed ? (
                        <p>
                            Chưa tải được danh mục học phần.{' '}
                            <button onClick={() => setRetry(retry + 1)}>
                                <RotateCw size={15} /> Thử lại
                            </button>
                        </p>
                    ) : !filtered ? (
                        <p>Đang tải dữ liệu…</p>
                    ) : !filtered.length ? (
                        <p>
                            {query
                                ? 'Không có kết quả phù hợp. Hãy thử một mã môn hoặc tên khác.'
                                : 'Chưa có dữ liệu để hiển thị.'}
                        </p>
                    ) : (
                        <>
                            {sections && (
                                <p>{termName && termName + ' · '}Số chỗ có thể thay đổi khi đăng ký.</p>
                            )}
                            {filtered.slice(0, limit).map((r) => {
                                const section = 'sectionCode' in r;
                                return (
                                    <div className="lookup-row" key={r.id}>
                                        <span>{section ? r.sectionCode : r.code}</span>
                                        <strong>{section ? r.courseName : r.name}</strong>
                                        <span>{r.credits} tín chỉ</span>
                                        <span>
                                            {section ? r.availableSeats + ' chỗ trống' : r.departmentCode}
                                        </span>
                                        <Link
                                            aria-label={
                                                'Xem trong đăng ký ' + (section ? r.sectionCode : r.code)
                                            }
                                            to={
                                                '/student?q=' +
                                                encodeURIComponent(section ? r.sectionCode : r.code)
                                            }
                                        >
                                            <ArrowRight size={20} />
                                        </Link>
                                    </div>
                                );
                            })}
                            {limit < filtered.length && (
                                <button className="load-more" onClick={() => setLimit(limit + perPage)}>
                                    Xem thêm
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </section>
    );
}
