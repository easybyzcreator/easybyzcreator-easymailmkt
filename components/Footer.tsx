
import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="w-full py-12 flex flex-col items-center justify-center space-y-5 bg-gradient-to-t from-black/40 to-transparent">
      <span className="text-[10px] text-gray-500 tracking-[0.4em] uppercase font-bold">
        Desenvolvido por
      </span>
      <a
        href="https://www.easybyzcreator.com"
        target="_blank"
        rel="noopener noreferrer"
        className="active:scale-95 transition-transform duration-200"
      >
        <img
          src="https://raw.githubusercontent.com/easybyzcreator/imagens/51484184e88200f6a6c17ba6fe2b1e5df24f25ba/logo%20easy%20byz%20-%20fundo%20transparente.png"
          alt="EASY BYZ CREATOR"
          className="w-28 opacity-75 hover:opacity-100 transition-opacity duration-300 cursor-pointer"
        />
      </a>
    </footer>
  );
};

export default Footer;
