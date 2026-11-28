import { useState } from 'react';
import './App.css';
import Navbar from './pages/Navbar';
import Footer from './pages/Footer';
import { Outlet } from 'react-router-dom';

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  return <div className="app-shell">
    <Navbar onSearch={setSearchQuery} />
    <main className="main-content"><Outlet context={{ searchQuery, setSearchQuery }} /></main>
    <Footer />
  </div>;
}
