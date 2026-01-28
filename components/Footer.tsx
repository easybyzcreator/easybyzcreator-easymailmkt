
import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="w-full py-12 flex flex-col items-center justify-center space-y-5 bg-gradient-to-t from-black/40 to-transparent">
      <span className="text-[10px] text-gray-500 tracking-[0.4em] uppercase font-bold">
        Desenvolvido por
      </span>
      <a
        href="https://easybyzcreatorpersonalapps.vercel.app/"
        target="_blank"
        rel="noopener noreferrer"
        className="active:scale-95 transition-transform duration-200"
      >
        <img
          src="https://i.ibb.co/G4qbjS3f/patitour-2026-01-27-T123931-917.png"
          alt="EASY BYZ CREATOR"
          className="w-28 grayscale opacity-40 hover:grayscale-0 hover:opacity-100 transition-all duration-700 ease-in-out cursor-pointer"
        />
      </a>
    </footer>
  );
};

export default Footer;
