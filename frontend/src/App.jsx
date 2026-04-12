import { useState } from 'react'
import './App.css'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './pages/Navbar'
import Footer from './pages/Footer'
import { Outlet } from 'react-router'


function App() {
  const [searchResults, setSearchResults] = useState([]);

  return (
    <>
      <Navbar onSearchResults={setSearchResults}/>
      <div className='main-content'>
        <Outlet context={{ searchResults, setSearchResults }} />
      </div>
      <Footer/>
      <ToastContainer autoClose={3000}/>
    </>
  )
}

export default App
