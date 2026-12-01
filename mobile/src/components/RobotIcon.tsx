import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

interface RobotIconProps {
  size?: number;
}

/** Friendly vector robot head matching the KharchaAI prototype. */
export const RobotIcon: React.FC<RobotIconProps> = ({ size = 32 }) => (
  <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <Defs>
      <LinearGradient id="botHead" x1="12" y1="16" x2="52" y2="56" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#F4F2FF" />
        <Stop offset="1" stopColor="#D8D2F8" />
      </LinearGradient>
      <LinearGradient id="botVisor" x1="16" y1="26" x2="48" y2="44" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#2D235C" />
        <Stop offset="1" stopColor="#1B143D" />
      </LinearGradient>
      <LinearGradient id="botAccent" x1="24" y1="6" x2="40" y2="20" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#2EE6A6" />
        <Stop offset="1" stopColor="#8B6CFF" />
      </LinearGradient>
    </Defs>
    {/* Antenna */}
    <Rect x="30" y="10" width="4" height="8" rx="2" fill="#8B6CFF" />
    <Circle cx="32" cy="8" r="4" fill="url(#botAccent)" />
    {/* Ears */}
    <Rect x="6" y="29" width="6" height="14" rx="3" fill="#8B6CFF" />
    <Rect x="52" y="29" width="6" height="14" rx="3" fill="#8B6CFF" />
    {/* Head */}
    <Rect x="11" y="18" width="42" height="36" rx="13" fill="url(#botHead)" stroke="#9C7BFF" strokeWidth="2.5" />
    {/* Visor */}
    <Rect x="17" y="26" width="30" height="16" rx="7" fill="url(#botVisor)" />
    {/* Glowing Eyes */}
    <Circle cx="25" cy="34" r="3.5" fill="#2EE6A6" />
    <Circle cx="39" cy="34" r="3.5" fill="#2EE6A6" />
    {/* Smile / Cheek accent */}
    <Rect x="26" y="46" width="12" height="3" rx="1.5" fill="#7C5CFF" />
  </Svg>
);
