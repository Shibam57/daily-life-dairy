import { useAuth } from '../../auth/context.js';
import { avatarError, AVATAR_ACCEPT } from '../../services/validation.js';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios, { errorMessage } from "../../services/api.js";
import { toast } from 'react-toastify';

const fadeInStagger = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.2,
    }
  }
};

const fadeItem = (delay = 0) => ({
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay }
  }
});

function Profile() {
  const fileInputRef = useRef(null);
  const { user: userInfo, updateUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const handleFileChange = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || loading) return;
    const validation = avatarError(file);
    if (validation) return toast.error(validation);
    setLoading(true);
    try {
      const data = new FormData(); data.append('avatar', file);
      const res = await axios.put(`/api/v1/users/update-avatar/${userInfo._id}`, data);
      updateUser(res.data.data);
      toast.success('Profile photo updated successfully!');
    } catch (err) { toast.error(errorMessage(err, 'Failed to update photo')); }
    finally { setLoading(false); }
  };
  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try { await logout(); toast.success('Logged out successfully!'); navigate('/login', { replace: true }); }
    catch (err) { toast.error(errorMessage(err, 'Logout failed')); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 to-blue-200 flex items-center justify-center px-4">
      <motion.div
        className="w-full max-w-md p-8 rounded-3xl shadow-2xl backdrop-blur-md bg-white/80 border border-white/50"
        initial="hidden"
        animate="visible"
        variants={fadeInStagger}
      >
        <motion.div
        className="relative w-28 h-28 mx-auto mb-6"
        variants={fadeItem(0)}
        >

            <motion.img
            src={userInfo.avatar}
            alt="Avatar"
            className="w-full h-full rounded-full object-cover border-4 border-blue-500 shadow-lg"
            whileHover={{ scale: 1.03 }}
            
            />

            <input
            type="file"
            accept={AVATAR_ACCEPT}
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            />

            <motion.button
            onClick={() => fileInputRef.current?.click()} disabled={loading} aria-label="Update avatar"
            className="absolute top-21 right-1 bg-white rounded-full shadow-md hover:bg-gray-100 transition"
            whileHover={{ scale: 1.1 }}
            title="Edit Image"
            >
                ✏️
            </motion.button>
        </motion.div>

        <motion.h2
          className="text-3xl font-bold text-center text-gray-800 mb-2 tracking-wide"
          variants={fadeItem(0.2)}
        >
          {userInfo.username}
        </motion.h2>

        <motion.p
          className="text-center text-gray-600 text-lg mb-4"
          variants={fadeItem(0.4)}
        >
          {userInfo.fullname}
        </motion.p>

        <motion.div
          className="flex items-center justify-center gap-3 mb-6"
          variants={fadeItem(0.5)}
        >
          <span className="bg-blue-100 text-blue-600 px-4 py-1 rounded-full text-sm font-medium shadow">
            ✉️ {userInfo.email}
          </span>
        </motion.div>

        <motion.button
          onClick={() => navigate("/home")}
          className="block w-full py-2 text-center bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-all"
          variants={fadeItem(0.6)}
          whileHover={{ scale: 1.02 }}
        >
          ← Go Back
        </motion.button>

        <motion.div className="mt-4 block w-full py-2 text-center bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-all"
          variants={fadeItem(0.63)}
          whileHover={{ scale: 1.02 }}
          ><Link className="block" to="/update-account">
            ✏️ Update Account
          </Link></motion.div>

        <motion.div className="mt-4 block w-full py-2 text-center bg-yellow-500 text-white font-semibold rounded-lg hover:bg-yellow-600 transition-all"
          variants={fadeItem(0.65)}
          whileHover={{ scale: 1.02 }}
          ><Link className="block" to="/change-password">
            🔒 Change Password
          </Link></motion.div>

        <motion.button
          onClick={handleLogout} disabled={loading}
          className="mt-4 block w-full py-2 text-center bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-all"
          variants={fadeItem(0.7)}
          whileHover={{ scale: 1.02 }}
        >
          🚪 Logout
        </motion.button>
      </motion.div>
      
    </div>
  );
}

export default Profile;