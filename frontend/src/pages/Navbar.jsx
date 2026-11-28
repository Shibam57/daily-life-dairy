import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import SearchBar from '../components/Search/SearchBar';
import { useAuth } from '../auth/context.js';
import { errorMessage } from '../services/api.js';
import { toast } from 'react-toastify';
import image from '../assets/large.svg';
import NavProfile from '../components/Cards/NavProfile';
import { Menu, X } from 'lucide-react';


function Navbar({ onSearch }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { user: userInfo, status, logout } = useAuth();
  const isLoggedIn = status === 'authenticated';
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => { if (!isLoggedIn) { setSearchQuery(''); onSearch(''); } }, [isLoggedIn, onSearch]);
  const handleSearch = e => {
    e.preventDefault();
    onSearch(searchQuery.trim());
    navigate('/home');
    setMenuOpen(false);
  };
  const onClearSearch = () => { setSearchQuery(''); onSearch(''); };
  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    try { await logout(); onClearSearch(); navigate('/login', { replace: true }); toast.success('Logged out.'); }
    catch (error) { toast.error(errorMessage(error, 'Logout failed. Please retry.')); }
    finally { setBusy(false); }
  };

  return (
    <nav className="flex flex-wrap gap-2 justify-between items-center px-4 sm:px-6 py-4 bg-gradient-to-br from-blue-500 via-fuchsia-500 to-purple-500 shadow-md w-full z-50">
      {/* Logo */}
      <div className="font-bold flex items-center">
        <Link to="/" className="flex items-center space-x-1">
          <img src={image} alt="notesLife" className="h-10 w-15" />
          <h2 className="flex items-end font-serif">
            <span className="text-slate-200 text-xl sm:text-xl italic">
              notes.
            </span>
            <span className="text-slate-900 text-sm sm:text-sm italic font-extrabold">
              life
            </span>
          </h2>
        </Link>
      </div>

      {isLoggedIn && (
        <div className="hidden lg:flex items-center gap-4">
          <SearchBar
            value={searchQuery}
            onChange={({ target }) => setSearchQuery(target.value)}
            handleSearch={handleSearch}
            onClearSearch={onClearSearch}
          />
        </div>
      )}

      {/* Desktop Links */}
      <div className="hidden lg:flex items-center space-x-6">
        {isLoggedIn ? (
          <>
            <NavLink
              to="/home"
              className={({ isActive }) =>
                `text-white hover:text-yellow-300 transition ${isActive ? 'font-bold underline' : ''}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/add-note"
              className={({ isActive }) =>
                `text-white hover:text-yellow-300 transition ${isActive ? 'font-bold' : ''}`
              }
            >
              Add Note
            </NavLink>
            <NavLink
              to="/about-us"
              className={({ isActive }) =>
                `text-white hover:text-yellow-300 transition ${isActive ? 'font-bold' : ''}`
              }
            >
              About Us
            </NavLink>

            <NavProfile userInfo={userInfo} />
            <button className="text-white underline" disabled={busy} onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className="block px-4 py-2 bg-blue-500 rounded-lg hover:bg-blue-600 transition">Login</Link>
            <Link to="/signup" className="block px-4 py-2 bg-blue-500 rounded-lg hover:bg-blue-600 transition">Signup</Link>
          </>
        )}
      </div>

      {/* Mobile Hamburger */}
      <div className="flex lg:hidden items-center gap-2">
    {isLoggedIn && (
      <SearchBar
        value={searchQuery}
        onChange={({ target }) => setSearchQuery(target.value)}
        handleSearch={handleSearch}
        onClearSearch={onClearSearch}
      />
    )}
    <button type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
      {menuOpen ? <X className="text-white" size={25} /> : <Menu className="text-white" size={25} />}
    </button>
  </div>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {menuOpen && (
          <>
            {/* Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="fixed inset-0 bg-black z-40"
              onClick={() => setMenuOpen(false)}
            />
            {/* Sidebar */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.3 }}
              className="fixed top-0 right-0 w-3/4 sm:w-1/2 h-full bg-gradient-to-br from-blue-500 via-fuchsia-500 to-purple-500 p-6 space-y-6 z-50 shadow-lg overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <button className="text-white" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X /></button>
              {isLoggedIn && (
                <>
                  {/* Profile at top */}
                  <div className="mb-4">
                    <NavProfile userInfo={userInfo} />
                  </div>
                </>
              )}

              {/* Links */}
              <div className="space-y-4">
                {isLoggedIn ? (
                  <>
                    <NavLink to="/home" onClick={() => setMenuOpen(false)} className="block text-white hover:text-yellow-300">
                      Home
                    </NavLink>
                    <NavLink to="/add-note" onClick={() => setMenuOpen(false)} className="block text-white hover:text-yellow-300">
                      Add Note
                    </NavLink>
                    <NavLink to="/about-us" onClick={() => setMenuOpen(false)} className="block text-white hover:text-yellow-300">
                      About Us
                    </NavLink>
                    <button className="text-white underline" disabled={busy} onClick={handleLogout}>Logout</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMenuOpen(false)} className="block text-center w-full px-4 py-2 bg-blue-500 rounded-lg hover:bg-blue-600 transition mb-4">Login</Link>
                    <Link to="/signup" onClick={() => setMenuOpen(false)} className="block text-center w-full px-4 py-2 bg-blue-500 rounded-lg hover:bg-blue-600 transition">Signup</Link>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </nav>
  );
}

export default Navbar;