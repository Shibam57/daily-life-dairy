import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios, { errorMessage } from "../../services/api.js";
import { motion } from 'framer-motion';
import { toast } from "react-toastify";
import { FaTrash, FaEdit } from "react-icons/fa";


const actionVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      delay: 0.3,
    },
  },
};

function NoteDetails() {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const [note, setNote] = useState(null);
  const [allNotes, setAllNotes] = useState([]);

  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [listPage, setListPage] = useState(1);
  const [listLoading, setListLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setNote(null); setError('');
    axios.get(`/api/v1/notes/get-note/${noteId}`, { signal: controller.signal }).then(res => {
      if (!controller.signal.aborted) setNote(res.data.data);
    }).catch(err => { if (!controller.signal.aborted) setError(errorMessage(err, 'Failed to load note')); });
    return () => controller.abort();
  }, [noteId, retry]);
  useEffect(() => {
    const controller = new AbortController();
    setListLoading(true); setListError(''); setAllNotes([]);
    axios.get('/api/v1/notes/get-notes', { params: { page: listPage, limit: 20 }, signal: controller.signal }).then(res => {
      if (!controller.signal.aborted) {
        setAllNotes(res.data.data);
      }
    }).catch(err => { if (!controller.signal.aborted) setListError(errorMessage(err, 'Could not load notes')); })
      .finally(() => { if (!controller.signal.aborted) setListLoading(false); });
    return () => controller.abort();
  }, [listPage, retry]);

  const handleEditNote = (note) =>{
    navigate(`/update-note/${note._id}`)
  }

  const handleDeleteNote = async (note) => {
    if (busy || !note?._id) return;
    const confirmDelete = window.confirm("Are you sure you want to delete this note?");
    if (!confirmDelete) return;

    setBusy(true);
    try {
      await axios.delete(`/api/v1/notes/delete-note/${note._id}`, {
        withCredentials: true,
      });
      toast.success("Note deleted");
      navigate("/"); 
    } catch (err) {
      toast.error(errorMessage(err, "Delete failed"));
    } finally { setBusy(false); }
  };
  

  const handleSelectNote = (noteId) => {
    navigate(`/get-note/${noteId}`);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen p-6 gap-6 bg-gray-50">
      
      <motion.div
        className="w-full md:w-2/3 bg-white p-6 shadow-lg rounded-xl"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {error ? <div role="alert">{error} <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button> <Link className="underline" to="/home">Go home</Link></div> : !note ? (
            <motion.p
            className="text-gray-800 text-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            >
                ⏳ Loading note details...
            </motion.p>
        ) : (
          <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <h2 className="text-3xl font-bold text-indigo-700 mb-4 break-words">{note.title}</h2>
            <p className="text-gray-800 text-lg mb-6 break-words whitespace-pre-wrap">{note.description}</p>

            <div className="text-sm text-gray-500">
              <p>📅 Created: {new Date(note.createdAt).toLocaleString()}</p>
              <p>✏️ Last Updated: {new Date(note.updatedAt).toLocaleString()}</p>
            </div>

            {note && (
                <motion.div
                className="flex items-center gap-4 mt-6"
                variants={actionVariants}
                initial="hidden"
                animate="visible"
                >

                    <button
                    onClick={(e) => {
                    e.stopPropagation();
                    handleEditNote(note)
                    }}
                    className="text-blue-500 hover:text-blue-600 p-2 rounded-full hover:bg-blue-50 transition"
                    title="Edit"
                    >
                      <FaEdit size={18} />
                    </button>

                    <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNote(note)
                    }}
                    className="text-red-500 hover:text-red-600 p-2 rounded-full hover:bg-red-50 transition"
                    title="Delete" disabled={busy}
                    >
                      <FaTrash size={18} />
                    </button>
                </motion.div>
            )}
          </motion.div>
        )}
      </motion.div>

      <motion.div
        className="w-full md:w-1/3 bg-white p-4 shadow-md rounded-xl overflow-y-auto max-h-[80vh]"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
      >
        <h3 className="text-xl font-semibold text-gray-700 mb-4">📚 All Notes</h3>
        {listLoading ? <p role="status">Loading notes…</p> : listError ? <p role="alert">{listError} <button className="underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p> : null}
        <ul className="space-y-4">
          {allNotes.map((n) => (
            <li
              key={n._id}

              className={`cursor-pointer border px-4 py-2 rounded hover:bg-indigo-50 transition ${n._id === noteId ? 'bg-indigo-100 border-indigo-500' : ''
              }`}
            >
              <button className="block w-full text-left font-semibold text-gray-800 truncate" onClick={() => handleSelectNote(n._id)}>{n.title}</button>
              <p className="text-sm text-gray-600 truncate">{n.description}</p>
            </li>
          ))}
        </ul>
        {!listLoading && !listError && <div className="flex gap-3 justify-center mt-4"><button disabled={listPage === 1} onClick={() => setListPage(p => p - 1)}>Previous</button><span>{listPage}</span><button disabled={allNotes.length < 20} onClick={() => setListPage(p => p + 1)}>Next</button></div>}
      </motion.div>
    </div>
  );
}

export default NoteDetails;