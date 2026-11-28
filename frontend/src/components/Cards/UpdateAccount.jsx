import { useState } from 'react';
import axios, { errorMessage } from "../../services/api.js";
import { toast } from 'react-toastify';
import { motion } from 'framer-motion';
import { useAuth } from '../../auth/context.js';
import { accountError } from '../../services/validation.js';
import { useNavigate } from 'react-router-dom';
import { FaUser, FaSignature } from "react-icons/fa"

function UpdateAccount() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ username: user.username, fullname: user.fullname });
  const [loading, setLoading] = useState(false);
  const handleChange = e => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  const handleUpdate = async e => {
    e.preventDefault();
    if (loading) return;
    const validation = accountError(formData);
    if (validation) return toast.error(validation);
    setLoading(true);
    try {
      const { data } = await axios.patch('/api/v1/users/update-account', { username: formData.username.trim(), fullname: formData.fullname.trim() });
      updateUser(data.data);
      toast.success(data.message || 'Account updated successfully');
      navigate('/profile', { replace: true });
    } catch (err) { toast.error(errorMessage(err, 'Failed to update account')); }
    finally { setLoading(false); }
  };

  return (
     <motion.div
      className="max-w-md mx-auto my-20 px-6 py-10 bg-white rounded-3xl shadow-2xl border border-blue-100"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <motion.h2
        className="text-3xl font-bold text-center text-blue-800 mb-2"
        initial={{ opacity: 0, y: -20 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: [1, 1.05, 1],
        }}
        transition={{
          duration: 1.5,
          ease: "easeInOut",
        }}
      >
        ✏️ Update Account
      </motion.h2>
      <p className="text-center text-gray-500 mb-6">
        Make changes to your profile details
      </p>

      <form onSubmit={handleUpdate} className="space-y-6">
        {/* Username */}
        <div className="relative">
          <FaUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            name="username" aria-label="Username" maxLength={50}
            placeholder="Username"
            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            value={formData.username}
            onChange={handleChange}
            required
          />
        </div>

        {/* Full Name */}
        <div className="relative">
          <FaSignature className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            name="fullname" aria-label="Full name" maxLength={100}
            placeholder="Full Name"
            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            value={formData.fullname}
            onChange={handleChange}
            required
          />
        </div>

        <motion.button
          type="submit"
          whileHover={{ scale: 1.03 }}
          disabled={loading}
          className="w-full py-2 bg-blue-600 text-white font-semibold rounded-lg shadow-md hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Updating..." : "✅ Save Changes"}
        </motion.button>
      </form>
    </motion.div>
  );
}

export default UpdateAccount;