package vn.edu.unieee.common.academic;

import org.springframework.http.HttpStatus;
import vn.edu.unieee.common.exception.UnieeeBusinessException;

public class AcademicConflict extends UnieeeBusinessException {
    public AcademicConflict(String message) {
        super("ACADEMIC_CONFLICT", HttpStatus.CONFLICT, message);
    }
}
