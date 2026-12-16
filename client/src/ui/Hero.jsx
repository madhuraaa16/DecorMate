import { motion } from "framer-motion";
import { Compare } from "@/components/ui/compare";
import { useNavigate } from "react-router-dom";

export default function Hero() {
  const navigate = useNavigate();

  const handleClick = () => {
    navigate('/upload-data');
  };
  return (
    <section className="relative w-full max-w-[1280px] mx-auto px-6 md:px-12 py-14 flex flex-col md:flex-row  gap-12 overflow-x-hidden bg-gradient-to-tr from-[#F3A49C] via-white to-white">
      {/* Left content */}
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="cursor-pointer flex-1 flex flex-col items-start"
      >
        <h2 className="font-['Judson'] text-5xl md:text-6xl text-[#F3A49C] mb-6 leading-tight">
          <span className="text-[#F3A49C]">Redefine</span>{" "}
          <span className="text-[#F3A49C]">
            Your
          </span>{" "}
          <span className="text-[#F3A49C]">Space</span>
        </h2>
        <div className="text-gray-800 text-base md:text-xl leading-relaxed mb-8">
          See your room redesigned in any style you love, instantly. Our AI
          creates a complete visual makeover and recommends furniture and decor
          products in your budget to bring your dream space to life.
        </div>
        <motion.button
        onClick={handleClick}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="cursor-pointer !rounded-full !bg-[#F3A49C] !px-10 !py-4 !text-lg !font-bold text-white !shadow-md !hover:bg-[#e8938a] transition"
        >
          GET STARTED
        </motion.button>
      </motion.div>

      {/* Right visuals */}
      <div className="p-2 border rounded-3xl bg-[#F3A49C]  border-[#F3A49C] px-2">
        <Compare
          firstImage="/images/living-room.webp"
          secondImage="/images/hero-2.png"
          firstImageClassName="object-contain object-left-top"
          secondImageClassName="object-contain object-left-top"
          className="w-[500px] md:w-[600px] h-220px md:h-220px"
          slideMode="hover"
        />
      </div>
    </section>
  );
}
