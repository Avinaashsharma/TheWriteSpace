import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/axios';
import AuthForm from '../components/common/AuthForm';
import useAuth from '../hooks/useAuth';

const REGISTER_FIELDS = [
  {
    name: 'name',
    label: 'Full Name',
    type: 'text',
    placeholder: 'Jane Developer',
    autoComplete: 'name',
  },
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
    placeholder: 'At least 6 characters',
    autoComplete: 'new-password',
  },
];

const Register = () => {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!values.name.trim() || !values.email.trim() || !values.password) {
      setError('Name, email, and password are required.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setError('Please provide a valid email address.');
      return;
    }

    if (values.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const trimmedEmail = values.email.trim().toLowerCase();
    setIsSubmitting(true);
    try {
      const data = await register(values.name.trim(), trimmedEmail, values.password);
      navigate('/verify-email', {
        replace: true,
        state: {
          email: data.email || trimmedEmail,
          notice: data.message || 'Verification code sent to your email address.',
          noticeType: 'success',
          cooldownSeconds: data.cooldownSeconds ?? 60,
        },
      });
    } catch (err) {
      const payload = err?.response?.data;
      if (payload?.requiresVerification) {
        navigate('/verify-email', {
          replace: true,
          state: {
            email: payload.email || trimmedEmail,
            notice: payload.message,
            noticeType: 'success',
            cooldownSeconds: payload.cooldownSeconds ?? 0,
          },
        });
        return;
      }
      setError(getApiErrorMessage(err, 'Registration failed. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthForm
      title="Create your account"
      subtitle="Join developers sharing technical writing on The WriteSpace."
      submitLabel="Create account"
      fields={REGISTER_FIELDS}
      values={values}
      onChange={handleChange}
      onSubmit={handleSubmit}
      error={error}
      isSubmitting={isSubmitting}
      footerText="Already have an account?"
      footerLinkText="Log in"
      footerLinkTo="/login"
    />
  );
};

export default Register;
