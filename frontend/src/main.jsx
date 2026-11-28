import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter, Navigate, Link } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import { MotionConfig } from 'framer-motion';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import App from './App.jsx';
import AuthProvider from './auth/AuthProvider.jsx';
import RequireAuth from './auth/RequireAuth.jsx';
import AddNote from './components/AddNote.jsx';
import EditNote from './components/Cards/EditNote.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Home from './pages/Home.jsx';
import NoteDetails from './components/Cards/NoteDetails.jsx';
import Profile from './components/Cards/Profile.jsx';
import ChangePassword from './components/ChangePassword.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import UpdateAccount from './components/Cards/UpdateAccount.jsx';
import AboutUs from './components/AboutUs.jsx';

function NotFound() { return <main className="p-12 text-center"><h1 className="text-2xl font-bold">Page not found</h1><Link className="underline" to="/home">Go home</Link></main>; }
const router = createBrowserRouter([
  { path: '/', element: <App />, children: [
    { index: true, element: <Navigate to="/home" replace /> },
    { path: 'about-us', element: <AboutUs /> },
    { element: <RequireAuth />, children: [
      { path: 'home', element: <Home /> },
      { path: 'add-note', element: <AddNote /> },
      { path: 'update-note/:noteId', element: <EditNote /> },
      { path: 'get-note/:noteId', element: <NoteDetails /> },
      { path: 'profile', element: <Profile /> },
      { path: 'change-password', element: <ChangePassword /> },
      { path: 'update-account', element: <UpdateAccount /> },
    ] },
    { path: '*', element: <NotFound /> },
  ] },
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/verify-email/:token', element: <VerifyEmail /> },
]);
createRoot(document.getElementById('root')).render(
  <StrictMode><MotionConfig reducedMotion="user"><AuthProvider><RouterProvider router={router} /><ToastContainer autoClose={3000} /></AuthProvider></MotionConfig></StrictMode>,
);
