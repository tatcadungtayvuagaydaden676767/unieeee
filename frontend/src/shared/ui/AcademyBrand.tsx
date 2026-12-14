import { Link } from 'react-router-dom';
import seal from '../../../tuat-mascot/src/kma.png';

export function AcademyBrand() {
    return (
        <Link to="/" className="academy-brand" aria-label="Trang chủ Học viện Kỹ thuật Mật mã">
            <img src={seal} alt="" width="52" height="58" />
            <span>
                Học viện Kỹ thuật Mật mã<small>Academy of Cryptography Techniques</small>
            </span>
        </Link>
    );
}
