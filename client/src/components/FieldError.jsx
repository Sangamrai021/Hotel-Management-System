const FieldError = ({ message }) => (
    message ? <div className="form-field-error">{message}</div> : null
);

export default FieldError;
