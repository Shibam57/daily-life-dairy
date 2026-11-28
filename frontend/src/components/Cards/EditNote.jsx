import { noteErrors } from '../../services/validation.js';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom';
import axios, { errorMessage } from "../../services/api.js";
import { toast } from 'react-toastify';
import { motion } from 'framer-motion';

const fadeIn = (delay = 0) => ({
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { delay, duration: 0.5, ease: 'easeOut' },
  },
});

const EditNote = () => {

    const {noteId} = useParams();
    const navigate = useNavigate();
    const [note, setNote] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
      const controller = new AbortController();
      setNote(null); setError('');
      axios.get(`/api/v1/notes/get-note/${noteId}`, { signal: controller.signal }).then(res => {
        if (!controller.signal.aborted) setNote(res.data.data);
      }).catch(err => { if (!controller.signal.aborted) setError(errorMessage(err, 'Failed to load note')); });
      return () => controller.abort();
    }, [noteId, retry]);
    const handleUpdate = async e => {
      e.preventDefault();
      if (busy || !note) return;
      const errors = noteErrors(note);
      if (Object.keys(errors).length) return toast.error(Object.values(errors)[0]);
      setBusy(true);
      try {
        await axios.put(`/api/v1/notes/update-note/${noteId}`, { title: note.title.trim(), description: note.description.trim() });
        toast.success('Note updated successfully');
        navigate(`/get-note/${noteId}`, { replace: true });
      } catch (err) { toast.error(errorMessage(err, 'Failed to update note')); }
      finally { setBusy(false); }
    };
    if (error) return <div className="p-8 text-center" role="alert">{error} <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button> <Link className="underline" to="/home">Go home</Link></div>;
    if (!note) return <p role="status" className="p-8 text-center">Loading note…</p>;

  return (
    <div className="relative w-full max-w-xl mx-auto p-6">
    <motion.div
      className="absolute top-1/2 left-1/2 w-[360px] h-[460px] -translate-x-1/2 -translate-y-1/2 rounded-3xl ring-4 ring-purple-600 animate-spin-slow blur-md opacity-30 z-0"
      initial={{ rotate: 0 }}
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 10, ease: "linear" }}
      />
    <motion.div
      className="relative w-full max-w-xl mx-auto my-20 p-6 bg-white/20 shadow-2xl rounded-2xl"
      initial="hidden"
      animate="visible"
      variants={{ 
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.15,
          },
        },
      }}
    >
      
      <motion.h2
        className="text-2xl font-bold mb-6 text-center text-gray-700"
        variants={fadeIn(0)}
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
        ✏️ Update Your Note
      </motion.h2>

      <form onSubmit={handleUpdate}>
        <motion.input
          type="text"
          placeholder="Title" aria-label="Title" required maxLength={50}
          className="w-full mb-4 p-3 border border-gray-300 rounded-md"
          value={note.title}
          onChange={(e) => setNote({ ...note, title: e.target.value })}
          variants={fadeIn(0.1)}
        />

        <motion.textarea
          placeholder="Description" aria-label="Description" required maxLength={50000}
          className="w-full mb-4 p-3 border border-gray-300 rounded-md h-40"
          value={note.description}
          onChange={(e) => setNote({ ...note, description: e.target.value })}
          variants={fadeIn(0.2)}
        />

        <motion.button
          type="submit" disabled={busy}
          className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition"
          variants={fadeIn(0.3)}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          {busy ? "Saving…" : "Update Note"}
        </motion.button>
      </form>
      <Link className="block text-center mt-3 underline" to={`/get-note/${noteId}`}>Cancel</Link>
    </motion.div>
    </div>
  )
}

export default EditNote
