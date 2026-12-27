import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/axios';
import AuthForm from '../components/common/AuthForm';
import useAuth from '../hooks/useAuth';

const LOGIN_FIELDS = [
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    placeholder: 'you@example.com',
    autoComplete: 'email',
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    placeholder: 'Enter your password',
    autoComplete: 'current-password',
  },
];

const Login = () => {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const redirectTo = from?.pathname ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/';
  const [values, setValues] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setUnverifiedEmail('');

    if (!values.email.trim() || !values.password) {
      setError('Email and password are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const payload = err?.response?.data;
      if (payload?.requiresVerification) {
        setUnverifiedEmail(payload.email || values.email.trim().toLowerCase());
      }
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthForm
      title="Welcome back"
      subtitle="Log in to your TheWriteSpace account."
      submitLabel="Log in"
      fields={LOGIN_FIELDS}
      values={values}
      onChange={handleChange}
      onSubmit={handleSubmit}
      error={error}
      notice={
        unverifiedEmail ? (
          <p className="auth-verify-helper">
            <Link
              to="/verify-email"
              state={{
                email: unverifiedEmail,
                notice: 'Enter your verification code or request a new one.',
                noticeType: 'error',
              }}
              className="text-link"
            >
              Verify {unverifiedEmail} now &rarr;
            </Link>
          </p>
        ) : null
      }
      isSubmitting={isSubmitting}
      footerText="New to The WriteSpace?"
      footerLinkText="Create an account"
      footerLinkTo="/register"
    />
  );
};

export default Login;
