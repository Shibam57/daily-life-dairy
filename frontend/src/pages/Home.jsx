import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import axios, { errorMessage } from "../services/api.js";
import { motion } from "framer-motion";
import { toast } from "react-toastify";
import NoteBox from "../components/Cards/NoteBox"
import { useOutletContext } from "react-router-dom";
import { fetchSearchResults } from "../components/Search/FetchSearch.js";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const PAGE_SIZE = 20;
const Home = () => {
  const [notes, setNotes] = useState([]);
  const { searchQuery } = useOutletContext();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => { setPage(1); }, [searchQuery]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setNotes([]);
    fetchSearchResults(searchQuery, { page, limit: PAGE_SIZE, signal: controller.signal }).then(items => {
      if (controller.signal.aborted) return;
      setNotes(items);
    }).catch(err => { if (!controller.signal.aborted) setError(errorMessage(err, 'Could not load notes.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [searchQuery, page, reload]);
  const handlePinNote = async note => {
    if (busy) return;
    setBusy(true);
    try { await axios.patch(`/api/v1/notes/update-pinned/${note._id}`, { isPinned: !note.isPinned }); setReload(n => n + 1); toast.success(note.isPinned ? 'Note unpinned.' : 'Note pinned.'); }
    catch (err) { toast.error(errorMessage(err, 'Failed to update pin.')); }
    finally { setBusy(false); }
  };
  const handleEditNote = note => navigate(`/update-note/${note._id}`);
  const handleDeleteNote = async note => {
    if (busy || !window.confirm('Are you sure you want to delete this note?')) return;
    setBusy(true);
    try { await axios.delete(`/api/v1/notes/delete-note/${note._id}`); setReload(n => n + 1); toast.success('Note deleted.'); }
    catch (err) { toast.error(errorMessage(err, 'Delete failed.')); }
    finally { setBusy(false); }
  };

  return (
    <motion.div
      className="min-h-screen py-10 px-4 relative overflow-hidden"
      initial="hidden"
      animate="visible"
      variants={containerVariants}
    >
      <motion.div
      className="fixed top-0 left-0 w-full h-full bg-gradient-to-br from-pink-500 via-purple-100 to-indigo-500 -z-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1 }}
      />
  
      <motion.div
      className="absolute w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-40 pointer-events-none animate-blob"
      style={{ top: '-5rem', left: '-5rem' }}
      />
      <motion.div
      className="absolute w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply filter blur-3xl opacity-40 pointer-events-none animate-blob animation-delay-2000"
      style={{ top: '10rem', right: '-5rem' }}
      />
      <motion.div
      className="absolute w-72 h-72 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-40 pointer-events-none animate-blob animation-delay-4000"
      style={{ bottom: '-5rem', left: '20%' }}
      />
      <motion.h1
        className="text-3xl font-bold mb-6 text-gray-800"
        initial={{ opacity: 0, y: -30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        📝 Your Notes
      </motion.h1>

      {searchQuery && <p className="mb-4 break-words">Search: {searchQuery}</p>}
      {loading ? <p role="status">Loading notes…</p> : error ? <p role="alert">{error} <button className="underline" onClick={() => setReload(n => n + 1)}>Retry</button></p> : notes.length === 0 ? <p>{page > 1 ? "No more notes. Go to the previous page." : searchQuery ? "No matching notes." : "No notes yet. Create your first note!"}</p> : null}
      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {notes.map((note) => (
          <NoteBox key={note._id} note={note} onPinNote={handlePinNote} onEdit={handleEditNote} onDelete={handleDeleteNote} busy={busy} />
        ))}
      </motion.div>

      {!loading && !error && <div className="flex items-center justify-center gap-4 mt-8"><button disabled={page === 1 || busy} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page}</span><button disabled={notes.length < PAGE_SIZE || busy} onClick={() => setPage(p => p + 1)}>Next</button></div>}
      <motion.div
        initial={{ opacity: 0, scale: 0.5, y: 50 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="fixed bottom-6 right-6 z-20"
      >
        <NavLink
          to="/add-note"
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-full shadow-lg text-lg font-medium transition"
        >
          ➕ Add Note
        </NavLink>
      </motion.div>
    </motion.div>
  );
};

export default Home;