import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { auth } from "../firebase"; 
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useEffect, useRef, useState } from "react";

export default function Navbar() {
  const navigate = useNavigate();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [user, setUser] = useState(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsDropdownOpen(false);
      navigate("/login"); // Redirect to login page
      // Or use window.location.href = '/login' if not using React Router
    } catch (error) {
      console.error("Logout error:", error);
      alert("Failed to logout. Please try again.");
    }
  };
  return (
    <header className="w-full bg-white py-6 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
        {/* Logo */}
        <div
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => navigate("/")}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center">
            <svg
              width="36"
              height="44"
              viewBox="0 0 56 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M25.8221 31.9883C9.96457 31.9709 2.75375 20.7431 2.55631 7.48781C2.51435 4.91245 4.36353 3.47917 6.67329 3.47917H25.1638C39.5913 3.47917 52.9415 15.0623 53.4442 32C52.9415 48.9435 39.5913 60.5208 25.1578 60.5208H6.67313C4.36337 60.5208 2.51419 59.0875 2.55615 56.5122C2.75359 43.2626 9.96441 32.0291 25.822 32.0117L33.266 32C40.8771 31.9775 47.0659 37.9669 47.089 45.3777C47.089 45.4009 47.089 45.4244 47.089 45.4477V49.7942"
                stroke="#F3A49C"
                stroke-width="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="font-['Judson'] text-[#F3A49C] text-[24px] font-semibold">
            DecorMate
          </div>
        </div>

        {/* Center pill navigation */}
        <motion.nav
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="hidden md:flex items-center gap-8 w-2xl justify-between rounded-full bg-white px-10 py-3 shadow-[0_3px_15px_rgba(0,0,0,0.1)]"
        >
          <div
            onClick={() => navigate("/")}
            className="cursor-pointer text-lightrose font-semibold hover:text-rose transition-colors"
          >
            Home
          </div>
          <span className="text-gray-700 hover:text-rose transition-colors cursor-pointer">
            Features
          </span>
          <div className="relative group">
            <span className="text-gray-700 hover:text-rose transition-colors cursor-pointer">
              SignUp/Login
            </span>
            {/* Dropdown Menu */}
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 mt-2 w-40 bg-white rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-300 z-50 border border-gray-100">
              <div className="py-2">
                <div
                  onClick={() => navigate("/login")}
                  className="block cursor-pointer px-4 py-2 text-gray-700 rounded-2xl m-2 hover:bg-lightrose/30 transition-colors"
                >
                  Login
                </div>
                <div
                  onClick={() => navigate("/signup")}
                  className="block cursor-pointer px-4 py-2 text-gray-700 rounded-2xl m-2 hover:bg-lightrose/30 transition-colors"
                >
                  Sign Up
                </div>
              </div>
            </div>
          </div>
        </motion.nav>

        {/* Profile Icon */}
        <div className="relative" ref={dropdownRef}>
          {/* Profile Icon */}
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="w-12 h-12 rounded-full flex items-center justify-center hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 90 90"
              xmlns="http://www.w3.org/2000/svg"
            >
              <image
                href="data:image/png;base64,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"
                width="90"
                height="90"
                preserveAspectRatio="xMidYMid slice"
              />
            </svg>
          </button>

          {/* Dropdown Menu */}
          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
              {/* Greeting */}
              <div className="px-4 py-3 border-b border-gray-100">
                <p className="text-sm text-gray-500">Hi,</p>
                <p className="text-base font-semibold text-gray-800 truncate">
                  {user?.displayName || user?.email || "User"}
                </p>
              </div>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    navigate("/profile");
                  }}
                  className="w-full text-left px-4 py-3 text-sm text-gray-800 hover:bg-rose-50 transition-colors"
                >
                  Profile — Creations &amp; Wishlist
                </button>
              )}

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
