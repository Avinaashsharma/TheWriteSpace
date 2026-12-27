import { Link } from 'react-router-dom';
import ErrorMessage from './ErrorMessage';

const AuthForm = ({
  title,
  subtitle,
  submitLabel,
  fields,
  values,
  onChange,
  onSubmit,
  error,
  notice,
  isSubmitting,
  footerText,
  footerLinkText,
  footerLinkTo,
}) => (
  <section className="auth-container">
    <div className="auth-card">
      <div className="auth-header">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <ErrorMessage message={error} />
      {notice}

      <form onSubmit={onSubmit} className="auth-form" noValidate>
        {fields.map((field) => (
          <div className="form-group" key={field.name}>
            <label htmlFor={field.name}>{field.label}</label>
            <input
              id={field.name}
              name={field.name}
              type={field.type}
              value={values[field.name]}
              onChange={onChange}
              placeholder={field.placeholder}
              autoComplete={field.autoComplete}
              required
            />
          </div>
        ))}

        <button type="submit" className="btn btn-primary btn-full" disabled={isSubmitting}>
          {isSubmitting ? 'Please wait...' : submitLabel}
        </button>
      </form>

      <p className="auth-footer">
        {footerText}{' '}
        <Link to={footerLinkTo} className="text-link">
          {footerLinkText}
        </Link>
      </p>
    </div>
  </section>
);

export default AuthForm;
