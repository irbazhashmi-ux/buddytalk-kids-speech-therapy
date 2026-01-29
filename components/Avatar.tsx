import React from 'react';

interface AvatarProps {
  isSpeaking: boolean;
  emotion: 'happy' | 'neutral' | 'encouraging' | 'celebrating';
  showInputRipple: boolean; // Re-added prop for visual input feedback
}

const Avatar: React.FC<AvatarProps> = ({ isSpeaking, emotion, showInputRipple }) => {
  return (
    <div className="relative w-64 h-64 md:w-80 md:h-80 mx-auto flex items-center justify-center">
      {/* Input Ripple - positioned behind avatar */}
      {showInputRipple && (
          <div className="absolute inset-0 bg-green-300 rounded-full blur-xl opacity-0 input-ripple-animation z-0"></div>
      )}
      {/* Background Glow */}
      <div className={`absolute inset-0 bg-blue-200 rounded-full blur-3xl opacity-40 transition-all duration-1000 ${isSpeaking ? 'scale-125 opacity-60' : 'scale-100'}`}></div>
      
      {/* Shadow under character */}
      <div className="absolute bottom-4 w-32 h-6 bg-black rounded-full blur-md float-shadow"></div>

      {/* Character Body (SVG) */}
      <svg viewBox="0 0 200 200" className="w-full h-full relative z-10 drop-shadow-2xl overflow-visible">
        {/* Simple Body */}
        <path d="M50 140 Q100 135 150 140 L175 220 L25 220 Z" fill="#3B82F6" />
        
        {/* Animated Head Group - Always idle for consistency */}
        <g className="head-idle">
          {/* Head Shape */}
          <circle cx="100" cy="80" r="62" fill="#FFDBAC" />
          
          {/* Hair */}
          <g>
            <path d="M38 80 Q38 18 100 18 Q162 18 162 80" fill="#4B2C20" />
            <path d="M38 80 Q60 45 100 55 Q140 45 162 80" fill="#4B2C20" />
            <path d="M90 20 Q100 0 115 22" fill="#4B2C20" />
          </g>

          {/* Ears */}
          <circle cx="38" cy="85" r="11" fill="#FFDBAC" />
          <circle cx="162" cy="85" r="11" fill="#FFDBAC" />

          {/* Eyes Group */}
          <g className={emotion === 'celebrating' ? 'animate-bounce' : ''}>
            <circle cx="75" cy="82" r="7" fill="#000" className={!isSpeaking && emotion !== 'celebrating' ? 'blink-animation' : ''} />
            <circle cx="125" cy="82" r="7" fill="#000" className={!isSpeaking && emotion !== 'celebrating' ? 'blink-animation' : ''} />
            <circle cx="78" cy="79" r="2.5" fill="#fff" />
            <circle cx="128" cy="79" r="2.5" fill="#fff" />
            
            {emotion === 'encouraging' && (
               <path d="M68 72 Q75 68 82 72 M118 72 Q125 68 132 72" fill="none" stroke="#4B2C20" strokeWidth="2" strokeLinecap="round" />
            )}
          </g>

          {/* Cheeks */}
          {(emotion === 'happy' || emotion === 'celebrating' || isSpeaking) && (
            <g opacity="0.3">
              <circle cx="62" cy="98" r="9" fill="#FF7777" />
              <circle cx="138" cy="98" r="9" fill="#FF7777" />
            </g>
          )}

          {/* Mouth Group - Positioned at 100, 115 */}
          <g transform="translate(100, 118)">
            {isSpeaking ? (
              /* Animated Talking Mouth */
              <rect 
                x="-18" 
                y="-12" 
                width="36" 
                height="24" 
                rx="12" 
                fill="#800000" 
                className="mouth-move" 
              />
            ) : emotion === 'neutral' ? (
              /* Neutral Mouth */
              <path d="M-15 0 Q0 2 15 0" stroke="#800000" strokeWidth="4" fill="none" strokeLinecap="round" />
            ) : (
              /* Happy/Encouraging Mouth */
              <path d="M-22 -6 Q0 18 22 -6" stroke="#800000" strokeWidth="5" fill="none" strokeLinecap="round" />
            )}

            {/* Listening Indicator */}
            {!isSpeaking && (emotion === 'neutral' || emotion === 'encouraging') && (
              <circle 
                cx="0" 
                cy="15" 
                r="4" 
                fill="#ADD8E6" 
                opacity="0.7" 
                className="listening-pulse-animation" 
              />
            )}
          </g>
        </g>
        
        {/* Arms movements */}
        {emotion === 'celebrating' ? (
          <g className="animate-pulse">
            <path d="M45 145 Q20 100 15 120" stroke="#FFDBAC" strokeWidth="14" fill="none" strokeLinecap="round" />
            <path d="M155 145 Q180 100 185 120" stroke="#FFDBAC" strokeWidth="14" fill="none" strokeLinecap="round" />
          </g>
        ) : (
           <> 
            <g className={!isSpeaking ? 'arm-idle-animation' : ''}> 
             <path d="M48 148 Q30 175 40 195" stroke="#FFDBAC" strokeWidth="14" fill="none" strokeLinecap="round" />
             <path d="M152 148 Q170 175 160 195" stroke="#FFDBAC" strokeWidth="14" fill="none" strokeLinecap="round" />
           </g>
          </>
        )}
      </svg>
    </div>
  );
};

export default Avatar;