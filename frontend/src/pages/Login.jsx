import { useState } from 'react';
import image from '../assets/add-male-user-color-icon.svg';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion'; 
import { toast } from 'react-toastify';

import { useAuth } from '../auth/context.js';
import { startSession, errorMessage } from "../services/api.js";

const fadeInStagger = (i) => ({
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.15, duration: 0.6, type: 'spring' }
  }
});

const dataName = ['identifier', 'password'];

function Login() {
  const [loginInfo, setLoginInfo] = useState({ identifier: '', password: '' });
  const [busy, setBusy] = useState(false);
  const { acceptUser, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = new URLSearchParams(location.search).get('verified') === 'true';
  const handleChange = e => setLoginInfo(prev => ({ ...prev, [e.target.name]: e.target.value }));
  const handleSubmit = async e => {
    e.preventDefault();
    if (busy || status === 'loading') return;
    const identifier = loginInfo.identifier.trim();
    if (!identifier || !loginInfo.password) return toast.error('Enter your username or email and password.');
    setBusy(true);
    try {
      const key = identifier.includes('@') ? 'email' : 'username';
      const user = await startSession({ [key]: identifier, password: loginInfo.password });
      acceptUser(user);
      toast.success('Login successful!');
      const from = location.state?.from;
      navigate(typeof from === 'string' && /^\/(?!\/)/.test(from) ? from : '/home', { replace: true });
    } catch (error) { toast.error(errorMessage(error, error.response ? 'Login failed.' : error.message || 'Login failed.')); }
    finally { setBusy(false); }
  };

  const bubble = (style) => (
    <div className={`absolute rounded-full animate-ping ${style}`} />
  );

  return (
    <div className='min-h-screen relative flex items-center justify-center overflow-hidden px-4 py-8 bg-gradient-to-br from-purple-600 via-fuchsia-500 to-blue-500 text-white'>
      {bubble("w-40 h-40 top-10 right-10 bg-blue-400")}
      {bubble("w-20 h-20 top-20 right-20 bg-blue-400")}
      {bubble("w-32 h-32 bottom-10 left-10 bg-fuchsia-400")}
      {bubble("w-16 h-16 bottom-18 left-18 bg-fuchsia-400")}

      <div className='relative flex justify-center z-10 w-full max-w-md'>
        <svg width="500" height="550" className="absolute">
          <circle cx="10" cy="280" r="230" fill="#9333ea" />
        </svg>
        <svg width="500" height="550" className="absolute">
          <circle cx="520" cy="280" r="230" fill="#9333ea" />
        </svg>

        <AnimatePresence>
          <motion.div
            key="login"
            initial={{ opacity: 0, scale: 0.6, rotate: -5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.6, rotate: 5 }}
            transition={{ type: 'spring', stiffness: 120, damping: 10 }}
            className='bg-white/10 border border-white/20 backdrop-blur-md p-6 rounded-3xl shadow-2xl w-full z-10 flex flex-col items-center'
          >
            <motion.img
              src={image}
              alt="Login Illustration"
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1 }}
              className="w-16 h-16 object-contain mb-4 drop-shadow-lg"
            />

            <motion.h1
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1 }}
              className='text-white text-2xl font-bold text-center mb-6 drop-shadow-lg'
            >
              Login
            </motion.h1>

            {notice && <p role="status" className="mb-4 text-center">Email verified! You can now log in.</p>}
            <form className='space-y-6 w-full max-w-xs' onSubmit={handleSubmit}>
              {dataName.map((field, i) => (
                <motion.div
                  key={field}
                  custom={i}
                  variants={fadeInStagger(i)}
                  initial="hidden"
                  animate="visible"
                >
                  <div className='relative w-full -mb-1.5'>
                    <label htmlFor={field} className='block mb-0.5 text-white'>
                      {field === 'identifier' ? 'Username or email' : 'Password'}
                    </label>
                    <input
                      type={field.includes('password') ? 'password' : 'text'}
                      name={field}
                      id={field}
                      required
                      autoComplete={field === "password" ? "current-password" : "username"}
                      value={loginInfo[field]}
                      placeholder=' '
                      onChange={handleChange}
                      className='peer w-full px-3 py-2 text-white bg-white/10 border border-white/30 rounded-md placeholder-transparent focus:outline-none focus:ring-4 focus:ring-purple-500 focus:scale-[1.05]  focus:bg-white/20 backdrop-blur transition-all duration-300'
                    />
                  </div>
                </motion.div>
              ))}

              <motion.button
                type="submit"
                disabled={busy || status === "loading"}
                whileHover={{ scale: 1.05, boxShadow: '0px 0px 20px 4px rgba(255,255,255,0.3)' }}
                whileTap={{ scale: 0.9 }}
                className='w-full mt-2 bg-purple-600 hover:bg-purple-700 transition font-bold py-3 rounded-xl'
              >
                {busy ? "Logging in…" : "Log In"}
              </motion.button>

              <p className='text-center text-sm text-white mt-2'>
                Don&apos;t have an account?{' '}
                <Link to="/signup" className="text-blue-800 underline hover:text-white">
                  Sign Up
                </Link>
              </p>
            </form>
          </motion.div>
        </AnimatePresence>
      </div>

    </div>
  );
}

export default Login;