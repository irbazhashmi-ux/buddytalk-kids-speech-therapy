import React, { useState, useEffect, useRef, useCallback } from 'react';
import Avatar from './components/Avatar';
import ParentPanel from './components/ParentPanel';
import { AppMode, PracticeWord } from './types';
import { GeminiLiveService } from './services/geminiLive';

// Audio Helpers
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Helper to generate SVG data URL for the word visual aid
const getWordVisualSvg = (word: string): string => {
  // Base SVG structure for a 200x200 icon
  const baseSvg = (content: string) => `
    <svg width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#ffffff" rx="20" ry="20"/>
      ${content}
    </svg>
  `;

  // Constants for scaling the provided 'cat' SVG
  const originalCatSvgViewBoxWidth = 188; // from -10 to 178
  const targetSvgViewBoxWidth = 200;
  const catScaleFactor = targetSvgViewBoxWidth / originalCatSvgViewBoxWidth;
  const catTranslateX = 10 * catScaleFactor; // Adjust for original viewBox starting at -10

  // Constants for scaling the provided 'apple' SVG
  const originalAppleSvgViewBoxWidth = 1024;
  const appleScaleFactor = targetSvgViewBoxWidth / originalAppleSvgViewBoxWidth;

  // Constants for scaling the provided 'ball' SVG
  const originalBallSvgViewBoxWidth = 511.936;
  const ballScaleFactor = targetSvgViewBoxWidth / originalBallSvgViewBoxWidth;


  switch (word.toLowerCase()) {
    case 'apple':
      return baseSvg(`
        <g transform="scale(${appleScaleFactor})">
          <path d="M283.9 136.9l10.9 119.9-131.3 55 86.2 50.2 91.5-54.8 89.6-24.4 65.1 13.5 16.1-66.1s-51.8-57.5-116.7-80.3-111.4-13-111.4-13z" fill="#95C751"></path>
          <path d="M341.2 307.2C273 335 145.4 459.5 204.8 637.1S376.3 888.6 412 894c35.7 5.4 87.6-31.5 116.4-31.5s53.8 34.7 89.5 32 112.8-32.5 149.7-93 117.1-213.9 92.2-328.1c-24.9-114.2-132.3-170.6-181.1-179.8s-132.3 6.3-156.2 5.6c-23.9-0.7-84.6-15.3-116.1-8.5-31.4 6.7-65.2 16.5-65.2 16.5z" fill="#F75252"></path>
          <path d="M861.2 471.3c-24.9-114.2-132.3-170.6-181.1-179.8-48.8-9.2-132.3 6.3-156.2 5.6s-84.6-15.3-116.1-8.5c-31.5 6.7-65.2 16.5-65.2 16.5-68.2 27.7-195.9 152.2-136.4 329.9s171.5 251.4 207.1 256.9c35.7 5.4 87.6-31.5 116.4-31.5s53.8 34.7 89.5 32c35.8-2.7 112.8-32.5 149.7-93 37-60.5 117.2-213.9 92.3-328.1zM703 735c-31.4 51.5-96.8 76.7-127.3 79.1-30.4 2.3-51.7-27.2-76.1-27.2-24.5 0-68.7 31.4-99 26.7-30.3-4.6-125.5-67.3-176.1-218.4-50.6-151.1 57.9-257 115.9-280.6 0 0 28.7-8.3 55.5-14 26.7-5.7 78.4 6.6 98.7 7.3 20.3 0.6 91.3-12.6 132.8-4.8 41.5 7.8 132.8 55.8 154 152.9 21.2 97.1-47.1 227.5-78.4 279z" fill="#EF3A3A"></path>
          <path d="M499.7 350.6s14.7-115.5 27.3-140.7 23.1-33.4 23.1-33.4l69.1 4.1 8.9 26s-70.8 85.1-81.3 105.2-13.8 44.5-13.8 44.5l-33.3-5.7z" fill="#F2F5FB"></path>
          <path d="M819.9 371.3c-50.2-61.4-127.1-99.5-200.6-99.5-11.9 0-22.9 1.4-33.4 3.5 25.7-35.1 52.4-62.2 52.9-62.6 4.4-4.4 5.3-11.1 2.2-16.5 0 0-15.4-31.3-26.5-31.3l-76.2-0.5c-4.5 0-8.8 2.2-11.3 6-8.4 12.3-15.3 26-21 40.1-85.4-92.9-218.4-94.1-224.3-94.1-7.1 0-13.1 5.5-13.7 12.6-0.3 3.7-4.9 64.5 14.2 121-31.8 6.6-101.3 24.1-133.4 55.2-3 2.9-4.5 6.9-4.1 11 0.4 4.1 2.6 7.8 6 10.2 2.1 1.4 45.2 30.3 87 43.9-0.3 0.3-0.6 0.6-0.8 1-50.9 62.3-70.1 140.8-53.8 221.1 35.1 173.8 149.2 315.1 254.4 315.1 22.2 0 42.5-6.8 60.4-20.2 19.1-14.3 41.9-14.3 61 0 17.9 13.4 38.2 20.2 60.4 20.2 105.2 0 219.3-141.4 254.4-315.1 16.2-80.3-2.9-158.8-53.8-221.1zM545.6 191.8h62.6l3.8 9.1c-14.8 15.7-48.5 53.5-72.8 95.4 0 0.1-0.1 0.1-0.1 0.1-0.2 0.4-0.4 0.8-0.7 1.2-1.5 2.6-2.9 5.1-4.3 7.7-0.7 1.2-1.4 2.5-2 3.7-1.7 3.3-3.3 6.6-4.9 10-0.2 0.4-0.4 0.9-0.6 1.3-3.4 7.4-6.4 14.8-8.8 22.1-3.4-0.4-6.8-1-10.1-1.8 0.5-10.1 1.5-24.1 3.6-40.2v-0.2c4.6-33.6 14.1-75.7 34.3-108.4z m-250.8-47.3c35.8 2.9 136.5 17.6 198.9 93.7 0.6 0.8 1.5 1.2 2.2 1.8-3.8 13.4-6.7 26.8-9 39.5-9.1-3.1-18.9-5.2-29.2-6.4L380 189.7c-5.2-5.6-13.8-5.8-19.4-0.7-5.5 5.2-5.8 13.8-0.7 19.4l60 64.3c-27.3 2.2-54.7 9.4-80.8 21-41.3-40.5-44.7-118.1-44.3-149.2z m-1.7 131.3c3.3 6.4 6.8 12.7 11 18.7l-55.2 3.4c-7.6 0.5-13.3 7-12.8 14.5 0.5 7.3 6.5 12.8 13.7 12.8h0.9l37.9-2.4c-10.4 7.6-20.4 15.9-29.8 24.9-26.6-6-57.8-22.8-76.4-33.8 31-19.4 82.5-32.6 110.7-38.1zM846.9 587c-35.4 175.4-146.3 293.2-227.6 293.2-16.3 0-30.7-4.8-44-14.7-14.5-10.8-30.7-16.2-46.9-16.2s-32.4 5.4-46.9 16.2c-13.2 9.9-27.6 14.7-44 14.7-81.3 0-192.2-117.8-227.6-293.2-14.6-72.1 2.5-142.5 48.2-198.3 45.1-55.2 113.9-89.4 179.4-89.4 17.4 0 32.4 2.5 45.5 7.7 0 0.3-0.1 0.6-0.1 1-0.5 4.4-0.9 8.7-1.3 12.7 0 0.4-0.1 0.7-0.1 1.1-0.2 2.6-0.4 5.2-0.6 7.6-4.7-3.3-8.8-7-12.1-11.2-4.6-6-13.2-7.1-19.2-2.5s-7.1 13.2-2.5 19.2c9.7 12.7 24.4 22.5 41.5 28.8 0.2 0.1 0.3 0.2 0.5 0.3 0.2 0.1 0.5 0.1 0.8 0.2 5.7 2 11.6 3.6 17.7 4.7 0.4 0.1 0.7 0.1 1.1 0.2 6.1 1.1 12.4 1.7 18.8 1.9h0.4c0.8 0 1.6 0.1 2.4 0.1 33.4 0 63.9-12.7 81.5-34 4.8-5.8 4-14.5-1.8-19.3-5.8-4.8-14.5-4-19.3 1.8-9.4 11.4-25.3 19.4-43.4 22.6 0.6-1.6 1.2-3.2 1.9-4.9 1.1-2.7 2.4-5.4 3.7-8.1 0.6-1.3 1.2-2.7 1.9-4 1.5-3 3.2-6.2 5-9.3 0.5-0.8 0.9-1.6 1.4-2.5 15.7-9.4 34.7-13.9 58.1-13.9 65.5 0 134.2 34.3 179.4 89.4 45.6 55.6 62.7 126 48.2 198.1z" fill="#004364"></path>
          <path d="M700.2 388.3m-15.8 0a15.8 15.8 0 1 0 31.6 0 15.8 15.8 0 1 0-31.6 0Z" fill="#004364"></path>
          <path d="M757.3 431.7m-15.8 0a15.8 15.8 0 1 0 31.6 0 15.8 15.8 0 1 0-31.6 0Z" fill="#004364"></path>
          <path d="M688.2 457.6m-15.8 0a15.8 15.8 0 1 0 31.6 0 15.8 15.8 0 1 0-31.6 0Z" fill="#004364"></path>
          <path d="M427.8 824.4m-15.8 0a15.8 15.8 0 1 0 31.6 0 15.8 15.8 0 1 0-31.6 0Z" fill="#004364"></path>
          <path d="M357 787.8m-15.8 0a15.8 15.8 0 1 0 31.6 0 15.8 15.8 0 1 0-31.6 0Z" fill="#004364"></path>
        </g>
      `);
    case 'ball':
      return baseSvg(`
        <g transform="scale(${ballScaleFactor})">
          <g>
            <g>
              <path style="fill:#00A1C6;" d="M13.592,338.107c2.428,24.505,25.485,63.011,61.352,98.878 c35.875,35.866,74.381,58.933,98.887,61.361c-12.209-36.105-32.653-70.038-61.431-98.807 C83.63,370.761,49.697,350.316,13.592,338.107"></path>
              <path style="fill:#00A1C6;" d="M338.179,13.521c2.428,24.505,25.485,63.011,61.352,98.878s74.381,58.933,98.887,61.361 c-12.217-36.105-32.653-70.038-61.431-98.807C408.208,46.175,374.284,25.73,338.179,13.521"></path>
            </g>
            <path style="fill:#FFD80F;" d="M498.414,173.757c-14.627-1.448-34.251-10.293-55.314-24.779 c-5.111,164.043-135.618,294.735-294.321,296.386c10.478,16.843,18.838,34.622,25.044,52.983c-0.168-0.018-0.362-0.062-0.538-0.088 c89.441,30.455,192.371,10.055,263.698-61.272c71.177-71.177,91.648-173.815,61.466-263.124L498.414,173.757z"></path>
            <path style="fill:#31BCEC;" d="M443.098,148.978c-14.23-9.781-29.105-22.113-43.564-36.573L112.399,399.54 c14.142,14.142,26.253,29.546,36.387,45.824C307.48,443.714,437.987,313.021,443.098,148.978"></path>
            <path style="fill:#FFD80F;" d="M66.567,363.152c16.287,10.134,31.691,22.237,45.833,36.387l287.135-287.135 c-14.46-14.46-26.792-29.343-36.573-43.564C198.911,73.952,68.227,204.459,66.567,363.152"></path>
            <path style="fill:#31BCEC;" d="M338.068,13.481C248.759-16.692,146.121,3.779,74.944,74.947 C3.626,146.274-16.775,249.204,13.672,338.654c-0.018-0.177-0.062-0.371-0.079-0.547c18.353,6.206,36.14,14.566,52.974,25.044 C68.226,204.457,198.91,73.95,362.962,68.839c-14.486-21.063-23.331-40.695-24.779-55.314L338.068,13.481z"></path>
            <path style="fill:#D1D4D1;" d="M424.501,96.262c2.26,0,4.52-0.865,6.241-2.586l12.306-12.306c-2.013-2.145-3.964-4.326-6.065-6.418 c-2.092-2.101-4.273-4.052-6.418-6.065L418.26,81.193c-3.452,3.452-3.452,9.031,0,12.482 C419.982,95.396,422.241,96.262,424.501,96.262"></path>
          </g>
        </g>
      `);
    case 'cat':
      return baseSvg(`
        <g transform="translate(${catTranslateX}, 0) scale(${catScaleFactor})">
          <path d="M17.5 7C21.0899 7 24 4.08985 24 0.5C24 0.331764 23.9936 0.165021 23.9811 0H33.0189C33.0064 0.165021 33 0.331764 33 0.5C33 4.08985 35.9101 7 39.5 7C43.0899 7 46 4.08985 46 0.5C46 0.331764 45.9936 0.165021 45.9811 0H55.0189C55.0064 0.165021 55 0.331764 55 0.5C55 4.08985 57.9101 7 61.5 7C65.0899 7 68 4.08985 68 0.5C68 0.331764 67.9936 0.165021 67.9811 0H77.0189C77.0064 0.165021 77 0.331764 77 0.5C77 4.08985 79.9101 7 83.5 7C87.0899 7 90 4.08985 90 0.5C90 0.331764 89.9936 0.165021 89.9811 0H99.0189C99.0064 0.165021 99 0.331764 99 0.5C99 4.08985 101.91 7 105.5 7C109.09 7 112 4.08985 112 0.5C112 0.331764 111.994 0.165021 111.981 0H121.019C121.006 0.165021 121 0.331764 121 0.5C121 4.08985 123.91 7 127.5 7C131.09 7 134 4.08985 134 0.5C134 0.331764 133.994 0.165021 133.981 0H143.019C143.006 0.165021 143 0.331764 143 0.5C143 4.08985 145.91 7 149.5 7C153.09 7 156 4.08985 156 0.5C156 0.331764 155.994 0.165021 155.981 0H168V12.0189C167.835 12.0064 167.668 12 167.5 12C163.91 12 161 14.9101 161 18.5C161 22.0899 163.91 25 167.5 25C167.668 25 167.835 24.9936 168 24.9811V34.0189C167.835 34.0064 167.668 34 167.5 34C163.91 34 161 36.9101 161 40.5C161 44.0899 163.91 47 167.5 47C167.668 47 167.835 46.9936 168 46.9811V56.0189C167.835 56.0064 167.668 56 167.5 56C163.91 56 161 58.9101 161 62.5C161 66.0899 163.91 69 167.5 69C167.668 69 167.835 68.9936 168 68.9811V78.0189C167.835 78.0064 167.668 78 167.5 78C163.91 78 161 80.9101 161 84.5C161 88.0899 163.91 91 167.5 91C167.668 91 167.835 90.9936 168 90.9811V100.019C167.835 100.006 167.668 100 167.5 100C163.91 100 161 102.91 161 106.5C161 110.09 163.91 113 167.5 113C167.668 113 167.835 112.994 168 112.981V122.019C167.835 122.006 167.668 122 167.5 122C163.91 122 161 124.91 161 128.5C161 132.09 163.91 135 167.5 135C167.668 135 167.835 134.994 168 134.981V144.019C167.835 144.006 167.668 144 167.5 144C163.91 144 161 146.91 161 150.5C161 154.09 163.91 157 167.5 157C167.668 157 167.835 156.994 168 156.981V166.019C167.835 166.006 167.668 166 167.5 166C163.91 166 161 168.91 161 172.5C161 176.09 163.91 179 167.5 179C167.668 179 167.835 178.994 168 178.981V188H155.981C155.726 184.644 152.922 182 149.5 182C146.078 182 143.274 184.644 143.019 188H133.981C133.726 184.644 130.922 182 127.5 182C124.078 182 121.274 184.644 121.019 188H111.981C111.726 184.644 108.922 182 105.5 182C102.078 182 99.2743 184.644 99.0189 188H89.9811C89.7257 184.644 86.9216 182 83.5 182C80.0784 182 77.2743 184.644 77.0189 188H67.9811C67.7257 184.644 64.9216 182 61.5 182C58.0784 182 55.2743 184.644 55.0189 188H45.9811C45.7257 184.644 42.9216 182 39.5 182C36.0784 182 33.2743 184.644 33.0189 188H23.9811C23.7257 184.644 20.9216 182 17.5 182C14.0784 182 11.2743 184.644 11.0189 188H0V178.981C0.165021 178.994 0.331764 179 0.5 179C4.08985 179 7 176.09 7 172.5C7 168.91 4.08985 166 0.5 166C0.331764 166 0.165021 166.006 0 166.019V156.981C0.165021 156.994 0.331764 157 0.5 157C4.08985 157 7 154.09 7 150.5C7 146.91 4.08985 144 0.5 144C0.331764 144 0.165021 144.006 0 144.019V134.981C0.165021 134.994 0.331764 135 0.5 135C4.08985 135 7 132.09 7 128.5C7 124.91 4.08985 122 0.5 122C0.331764 122 0.165021 122.006 0 122.019V112.981C0.165021 112.994 0.331764 113 0.5 113C4.08985 113 7 110.09 7 106.5C7 102.91 4.08985 100 0.5 100C0.331764 100 0.165021 100.006 0 100.019V90.9811C0.165021 90.9936 0.331764 91 0.5 91C4.08985 91 7 88.0899 7 84.5C7 80.9101 4.08985 78 0.5 78C0.331764 78 0.165021 78.0064 0 78.0189V68.9811C0.165021 68.9936 0.331764 69 0.5 69C4.08985 69 7 66.0899 7 62.5C7 58.9101 4.08985 56 0.5 56C0.331764 56 0.165021 56.0064 0 56.0189V46.9811C0.165021 46.9936 0.331764 47 0.5 47C4.08985 47 7 44.0899 7 40.5C7 36.9101 4.08985 34 0.5 34C0.331764 34 0.165021 34.0064 0 34.0189V24.9811C0.165021 24.9936 0.331764 25 0.5 25C4.08985 25 7 22.0899 7 18.5C7 14.9101 4.08985 12 0.5 12C0.331764 12 0.165021 12.0064 0 12.0189V0H11.0189C11.0064 0.165021 11 0.331764 11 0.5C11 4.08985 13.9101 7 17.5 7Z" fill="white"></path>
          <rect x="14" y="16" width="140" height="156" rx="4" fill="#FFD4CE"></rect>
          <path fill-rule="evenodd" clip-rule="evenodd" d="M68.931 66.0393C61.7368 58.7264 53.9799 51.6243 51.4023 52.0967C48.2901 52.667 44.8932 67.3291 42.6567 79.0813C34.7219 86.3087 29.9319 95.6832 29.9319 105.927C29.9319 128.787 53.7862 147.318 83.212 147.318C112.638 147.318 136.492 128.787 136.492 105.927C136.492 95.5631 131.589 86.089 123.487 78.828C121.25 67.1195 117.88 52.663 114.79 52.0967C112.217 51.6252 104.484 58.6998 97.3014 65.9983C92.8135 65.0448 88.0893 64.5357 83.212 64.5357C78.2653 64.5357 73.4759 65.0594 68.931 66.0393Z" fill="white"></path>
          <g style="mix-blend-mode:multiply">
            <path fill-rule="evenodd" clip-rule="evenodd" d="M52.5 123C72.6584 123 89 106.658 89 86.5C89 78.2619 86.2708 70.6612 81.6671 64.5528C77.2674 64.6501 73.0012 65.1618 68.931 66.0394C61.7368 58.7264 53.9799 51.6243 51.4023 52.0967C48.2901 52.6671 44.8932 67.3291 42.6567 79.0814C34.7219 86.3088 29.9319 95.6833 29.9319 105.927C29.9319 109.575 30.5395 113.114 31.6805 116.484C37.5855 120.592 44.7615 123 52.5 123Z" fill="#D4D4D4"></path>
          </g>
          <path d="M129.684 110.246C136.01 107.984 137.107 107.605 143.881 106.398" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M128.68 123.015C135.263 124.752 138.006 125.913 144.875 126.546" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M129.48 116.826C135.531 117.183 137.541 116.469 143.583 115.712" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M36.3165 110.246C29.99 107.984 28.8935 107.605 22.119 106.398" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M37.32 123.015C30.7369 124.752 27.9939 125.913 21.1248 126.546" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M36.5197 116.826C30.469 117.183 28.4593 116.469 22.417 115.712" stroke="#333333" stroke-width="1.76133" stroke-linecap="round" stroke-linejoin="round"></path>
          <circle cx="60.6903" cy="100.69" r="10.6903" fill="white"></circle>
          <circle cx="60.5" cy="100.5" r="8.5" fill="#333333"></circle>
          <circle cx="56.5" cy="96.5" r="1.5" fill="white"></circle>
          <circle cx="59.5" cy="100.5" r="2.5" fill="white"></circle>
          <circle cx="107.69" cy="100.69" r="10.6903" fill="white"></circle>
          <circle cx="107.5" cy="100.5" r="8.5" fill="#333333"></circle>
          <circle cx="103.5" cy="96.5" r="1.5" fill="white"></circle>
          <circle cx="106.5" cy="100.5" r="2.5" fill="white"></circle>
          <path d="M83.6035 111.015V117.18C83.6035 119.125 82.0263 120.702 80.0808 120.702H78.98C77.6425 120.702 76.5582 119.618 76.5582 118.281V118.281" stroke="#323232" stroke-width="1.32099" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M83.6035 111.015V117.18C83.6035 119.125 85.1806 120.702 87.1261 120.702H88.227C89.5645 120.702 90.6488 119.618 90.6488 118.281V118.281" stroke="#323232" stroke-width="1.32099" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M88.0068 112.336C88.0068 114.038 86.0353 115.418 83.6035 115.418C81.1716 115.418 79.2001 114.038 79.2001 112.336C79.2001 110.634 81.1716 108.813 83.6035 108.813C86.0353 108.813 88.0068 110.634 88.0068 112.336Z" fill="#323232"></path>
          <path d="M46.9868 75.5758C48.287 69.1415 49.5457 64.8142 52.1521 58.159C52.3509 57.6513 52.9626 57.4463 53.4254 57.7344C58.4748 60.8776 61.2523 63.2855 65.082 67.4084C65.5256 67.8859 65.3064 68.6621 64.6805 68.8438C58.0554 70.767 53.9388 72.0465 48.46 76.4423C47.8055 76.9674 46.8206 76.3983 46.9868 75.5758Z" fill="#AAAAAA"></path>
          <path d="M118.319 74.9496C117.655 68.3536 117.024 64.432 114.284 57.682C114.08 57.1791 113.469 56.9834 113.011 57.2747C108.433 60.1866 105.82 62.3483 101.533 66.3567C101.035 66.8219 101.234 67.6521 101.887 67.8468C108.391 69.7877 111.469 71.1688 116.845 75.7092C117.456 76.2249 118.399 75.7448 118.319 74.9496Z" fill="#AAAAAA"></path>
          <ellipse cx="56" cy="116" rx="6" ry="2" fill="#FFC7C3"></ellipse>
          <ellipse cx="112" cy="116" rx="6" ry="2" fill="#FFC7C3"></ellipse>
          <path d="M102.797 65.4472C102.893 65.3328 102.985 65.2129 103.071 65.0876C104.55 62.9455 104.047 60.0335 101.947 58.5833C99.8468 57.1332 96.9453 57.6942 95.4662 59.8363C95.3226 60.0442 95.1976 60.2594 95.0911 60.4799C94.3604 58.8285 92.7304 57.682 90.846 57.6912C88.2969 57.7037 86.2477 59.8264 86.269 62.4325C86.2804 63.8218 86.8779 65.068 87.8196 65.927C87.633 65.9715 87.4469 66.0277 87.2623 66.0959C84.8177 66.9993 83.5586 69.6676 84.4501 72.0558C85.3415 74.444 88.0459 75.6477 90.4904 74.7444C90.6224 74.6956 90.7509 74.6417 90.8758 74.583C90.8651 74.7206 90.8602 74.8599 90.8614 75.0005C90.8827 77.6066 92.9664 79.7091 95.5156 79.6966C98.0647 79.6842 100.114 77.5614 100.093 74.9554C100.091 74.7239 100.072 74.4964 100.039 74.2741C101.095 74.6967 102.315 74.7429 103.476 74.3139C105.92 73.4106 107.179 70.7423 106.288 68.3541C105.706 66.7938 104.349 65.7391 102.797 65.4472Z" fill="#FFA787"></path>
          <g style="mix-blend-mode:multiply">
            <circle cx="95.2914" cy="67.6056" r="2.83182" transform="rotate(34.6255 95.2914 67.6056)" fill="#FFA787" fill-opacity="0.5"></circle>
          </g>
        </g>
      `);
    case 'dog':
      return baseSvg(`
        <circle cx="100" cy="90" r="70" fill="#FBBF24"/>
        <path d="M60 110 Q40 150 90 150 Q160 150 140 110 Z" fill="#8B4513"/>
        <circle cx="80" cy="80" r="10" fill="#000"/>
        <circle cx="120" cy="80" r="10" fill="#000"/>
        <ellipse cx="100" cy="115" rx="18" ry="10" fill="#F7FAFC"/>
        <path d="M100 120 Q90 135 110 135 Q120 120 100 120 Z" fill="#000"/>
        <path d="M50 70 Q30 90 60 100" stroke="#8B4513" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M150 70 Q170 90 140 100" stroke="#8B4513" stroke-width="8" fill="none" stroke-linecap="round"/>
      `);
    case 'fish':
      return baseSvg(`
        <path d="M50 100 Q80 60 150 100 Q80 140 50 100 Z" fill="#3B82F6"/>
        <path d="M150 100 L180 80 L180 120 Z" fill="#3B82F6"/>
        <circle cx="70" cy="90" r="8" fill="#000"/>
        <path d="M85 110 Q90 118 95 110 Q100 102 95 95 Q90 88 85 95 Z" fill="#FBBF24"/>
        <path d="M100 70 Q110 60 120 70" stroke="#ADD8E6" stroke-width="3" fill="none"/>
      `);
    case 'goat':
      return baseSvg(`
        <circle cx="100" cy="110" r="70" fill="#D1D5DB"/>
        <path d="M70 60 Q80 40 100 50 Q120 40 130 60" stroke="#4A5568" stroke-width="8" fill="none" stroke-linecap="round"/>
        <path d="M60 120 Q50 140 90 140 Q130 140 120 120 Z" fill="#4A5568"/>
        <circle cx="80" cy="90" r="10" fill="#000"/>
        <circle cx="120" cy="90" r="10" fill="#000"/>
        <path d="M90 115 Q100 125 110 115" stroke="#000" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M70 70 L60 50 L50 70 L70 70 Z" fill="#4A5568" transform="rotate(-15 60 60)"/>
        <path d="M130 70 L140 50 L150 70 L130 70 Z" fill="#4A5568" transform="rotate(15 140 60)"/>
      `);
    case 'house':
      return baseSvg(`
        <rect x="50" y="90" width="100" height="80" fill="#FBBF24"/>
        <path d="M40 90 L100 40 L160 90 Z" fill="#EF4444"/>
        <rect x="75" y="110" width="50" height="60" fill="#A0AEC0"/>
        <rect x="60" y="100" width="20" height="20" fill="#F7FAFC"/>
        <rect x="120" y="100" width="20" height="20" fill="#F7FAFC"/>
        <path d="M100 40 L100 70" stroke="#8B4513" stroke-width="5" stroke-linecap="round"/>
        <circle cx="100" cy="75" r="8" fill="#8B4513"/>
      `);
    case 'igloo':
      return baseSvg(`
        <path d="M25 175 C25 100 100 40 175 100 C175 175 25 175 25 175 Z" fill="#ADD8E6"/>
        <path d="M85 175 Q100 140 115 175 Z" fill="#B0C4DE"/>
        <rect x="80" y="160" width="40" height="15" fill="#ADD8E6"/>
        <rect x="75" y="100" width="10" height="75" fill="#B0C4DE"/>
        <rect x="115" y="100" width="10" height="75" fill="#B0C4DE"/>
      `);
    case 'jump':
      return baseSvg(`
        <circle cx="100" cy="60" r="20" fill="#000"/>
        <line x1="100" y1="80" x2="100" y2="120" stroke="#000" stroke-width="6"/>
        <line x1="100" y1="90" x2="70" y2="115" stroke="#000" stroke-width="6"/>
        <line x1="100" y1="90" x2="130" y2="115" stroke="#000" stroke-width="6"/>
        <line x1="100" y1="120" x2="70" y2="160" stroke="#000" stroke-width="6"/>
        <line x1="100" y1="120" x2="130" y2="160" stroke="#000" stroke-width="6"/>
        <path d="M60 165 Q100 175 140 165" stroke="#A0AEC0" stroke-width="5" fill="none" stroke-linecap="round"/>
      `);
    case 'kite':
      return baseSvg(`
        <path d="M100 30 L170 100 L100 170 L30 100 Z" fill="#3B82F6"/>
        <line x1="100" y1="30" x2="100" y2="170" stroke="#4A5568" stroke-width="3"/>
        <line x1="30" y1="100" x2="170" y2="100" stroke="#4A5568" stroke-width="3"/>
        <line x1="100" y1="170" x2="120" y2="190" stroke="#4A5568" stroke-width="3"/>
        <path d="M120 190 L130 180 L140 190 Z" fill="#EF4444"/>
        <path d="M100 170 L80 190 L90 180 L100 170 Z" fill="#FBBF24"/>
      `);
    case 'lion':
      return baseSvg(`
        <circle cx="100" cy="100" r="70" fill="#D97706"/>
        <circle cx="100" cy="100" r="50" fill="#FBBF24"/>
        <circle cx="80" cy="85" r="8" fill="#000"/>
        <circle cx="120" cy="85" r="8" fill="#000"/>
        <ellipse cx="100" cy="110" rx="15" ry="8" fill="#F7FAFC"/>
        <path d="M100 115 Q90 130 110 130 Q120 115 100 115 Z" fill="#000"/>
        <path d="M100 30 L100 70" stroke="#D97706" stroke-width="5" stroke-linecap="round"/>
        <path d="M100 30 L80 40 L120 40 Z" fill="#D97706"/>
      `);
    case 'moon':
      return baseSvg(`
        <circle cx="110" cy="100" r="70" fill="#FBBF24"/>
        <circle cx="135" cy="100" r="70" fill="#FFFFFF"/>
        <path d="M80 70 A 5 5 0 0 1 85 75" fill="none" stroke="#D97706" stroke-width="3"/>
        <circle cx="80" cy="70" r="8" fill="#D97706"/>
        <circle cx="120" cy="50" r="10" fill="#D97706"/>
        <circle cx="140" cy="110" r="6" fill="#D97706"/>
      `);
    case 'nest':
      return baseSvg(`
        <path d="M40 150 Q100 100 160 150 Q150 180 50 180 Z" fill="#8B4513"/>
        <ellipse cx="100" cy="150" rx="60" ry="30" fill="#A0AEC0"/>
        <circle cx="80" cy="130" r="15" fill="#FFFFFF"/>
        <circle cx="120" cy="130" r="15" fill="#FFFFFF"/>
        <path d="M90 110 Q100 100 110 110" stroke="#8B4513" stroke-width="3" fill="none" stroke-linecap="round"/>
      `);
    case 'orange':
      return baseSvg(`
        <circle cx="100" cy="100" r="70" fill="#F97316"/>
        <path d="M100 30 L115 15 L120 50 Z" fill="#22C55E"/>
        <circle cx="115" cy="40" r="7" fill="#8B4513"/>
        <path d="M100 130 C110 140 120 135 125 120" fill="none" stroke="#D97706" stroke-width="3" stroke-linecap="round"/>
      `);
    case 'pig':
      return baseSvg(`
        <circle cx="100" cy="110" r="70" fill="#FBD7DD"/>
        <circle cx="100" cy="130" r="30" fill="#ECA2B0"/>
        <circle cx="90" cy="125" r="5" fill="#000"/>
        <circle cx="110" cy="125" r="5" fill="#000"/>
        <path d="M70 70 L90 100 L60 100 Z" fill="#FBD7DD"/>
        <path d="M130 70 L110 100 L140 100 Z" fill="#FBD7DD"/>
        <circle cx="80" cy="90" r="10" fill="#000"/>
        <circle cx="120" cy="90" r="10" fill="#000"/>
      `);
    case 'queen':
      return baseSvg(`
        <path d="M70 120 L80 70 L100 100 L120 70 L130 120 L70 120 Z" fill="#FFD700"/>
        <rect x="70" y="120" width="60" height="40" fill="#FFD700"/>
        <circle cx="75" cy="70" r="8" fill="#8B4513"/>
        <circle cx="100" cy="95" r="8" fill="#8B4513"/>
        <circle cx="125" cy="70" r="8" fill="#8B4513"/>
      `);
    case 'rabbit':
      return baseSvg(`
        <circle cx="100" cy="110" r="60" fill="#D1D5DB"/>
        <path d="M80 40 Q90 10 100 40 Q110 10 120 40 Q125 70 100 85 Z" fill="#D1D5DB"/>
        <path d="M80 40 Q90 10 100 40 Q110 10 120 40 Z" fill="#D1D5DB" transform="scale(-1,1) translate(-200,0)"/>
        <circle cx="80" cy="90" r="10" fill="#000"/>
        <circle cx="120" cy="90" r="10" fill="#000"/>
        <path d="M90 115 Q100 125 110 115" stroke="#000" stroke-width="4" fill="none" stroke-linecap="round"/>
      `);
    case 'sun':
      return baseSvg(`
        <circle cx="100" cy="100" r="60" fill="#FBBF24"/>
        <line x1="100" y1="30" x2="100" y2="170" stroke="#FBBF24" stroke-width="8" stroke-linecap="round"/>
        <line x1="30" y1="100" x2="170" y2="100" stroke="#FBBF24" stroke-width="8" stroke-linecap="round"/>
        <line x1="50" y1="50" x2="150" y2="150" stroke="#FBBF24" stroke-width="8" stroke-linecap="round"/>
        <line x1="150" y1="50" x2="50" y2="150" stroke="#FBBF24" stroke-width="8" stroke-linecap="round"/>
      `);
    case 'tree':
      return baseSvg(`
        <rect x="90" y="120" width="20" height="60" fill="#8B4513"/>
        <circle cx="100" cy="90" r="60" fill="#22C55E"/>
        <circle cx="70" cy="90" r="40" fill="#22C55E"/>
        <circle cx="130" cy="90" r="40" fill="#22C55E"/>
      `);
    case 'umbrella':
      return baseSvg(`
        <path d="M30 100 Q100 30 170 100 Z" fill="#3B82F6"/>
        <rect x="30" y="100" width="140" height="15" fill="#3B82F6"/>
        <rect x="98" y="115" width="4" height="60" fill="#4A5568"/>
        <path d="M100 175 Q120 190 140 160" stroke="#4A5568" stroke-width="6" fill="none"/>
        <line x1="100" y1="30" x2="100" y2="100" stroke="#ADD8E6" stroke-width="3"/>
        <line x1="100" y1="30" x2="50" y2="60" stroke="#ADD8E6" stroke-width="3"/>
        <line x1="100" y1="30" x2="150" y2="60" stroke="#ADD8E6" stroke-width="3"/>
      `);
    case 'van':
      return baseSvg(`
        <rect x="40" y="80" width="120" height="70" rx="10" ry="10" fill="#90CDF4"/>
        <rect x="110" y="85" width="40" height="40" fill="#F7FAFC"/>
        <circle cx="60" cy="160" r="15" fill="#4A5568"/>
        <circle cx="140" cy="160" r="15" fill="#4A5568"/>
        <line x1="100" y1="80" x2="100" y2="150" stroke="#90CDF4" stroke-width="3"/>
      `);
    case 'whale':
      return baseSvg(`
        <path d="M20 100 Q60 60 160 60 Q190 90 170 120 Q150 150 70 150 Q30 120 20 100 Z" fill="#3B82F6"/>
        <path d="M170 100 L190 80 L190 120 Z" fill="#3B82F6"/>
        <circle cx="60" cy="85" r="8" fill="#000"/>
        <path d="M160 50 Q170 30 180 40" stroke="#ADD8E6" stroke-width="4" fill="none"/>
      `);
    case 'xylophone':
      return baseSvg(`
        <rect x="40" y="60" width="120" height="15" fill="#EF4444"/>
        <rect x="45" y="80" width="110" height="15" fill="#FBBF24"/>
        <rect x="50" y="100" width="100" height="15" fill="#22C55E"/>
        <rect x="55" y="120" width="90" height="15" fill="#3B82F6"/>
        <rect x="60" y="140" width="80" height="15" fill="#90CDF4"/>
        <rect x="35" y="55" width="10" height="105" fill="#8B4513"/>
        <rect x="155" y="55" width="10" height="105" fill="#8B4513"/>
      `);
    case 'yak':
      return baseSvg(`
        <circle cx="100" cy="110" r="70" fill="#8B4513"/>
        <path d="M60 70 Q70 40 100 50 Q130 40 140 70" stroke="#000" stroke-width="8" fill="none" stroke-linecap="round"/>
        <circle cx="80" cy="90" r="10" fill="#000"/>
        <circle cx="120" cy="90" r="10" fill="#000"/>
        <line x1="80" y1="130" x2="60" y2="150" stroke="#000" stroke-width="4"/>
        <line x1="120" y1="130" x2="140" y2="150" stroke="#000" stroke-width="4"/>
      `);
    case 'zebra':
      return baseSvg(`
        <path d="M50 90 Q80 60 150 60 Q170 70 160 130 Q150 160 70 160 Q40 130 50 90 Z" fill="#FFFFFF"/>
        <rect x="70" y="60" width="15" height="100" fill="#000"/>
        <rect x="100" y="60" width="15" height="100" fill="#000"/>
        <rect x="130" y="60" width="15" height="100" fill="#000"/>
        <path d="M160 90 Q170 70 180 60" stroke="#000" stroke-width="5" fill="none"/>
        <path d="M50 90 Q30 70 20 60" stroke="#000" stroke-width="5" fill="none"/>
        <path d="M60 50 L80 30 L100 50 L120 30 L140 50" stroke="#000" stroke-width="5" fill="none" stroke-linecap="round"/>
      `);
    case 'boat':
      return baseSvg(`
        <path d="M30 130 Q100 160 170 130 L170 150 L30 150 Z" fill="#8B4513"/>
        <rect x="90" y="70" width="20" height="60" fill="#A0AEC0"/>
        <path d="M110 70 L100 40 L90 70 Z" fill="#F7FAFC"/>
        <rect x="100" y="140" width="10" height="10" fill="#4A5568"/>
      `);
    case 'car':
      return baseSvg(`
        <rect x="40" y="90" width="120" height="50" rx="8" ry="8" fill="#EF4444"/>
        <rect x="100" y="70" width="40" height="30" rx="5" ry="5" fill="#F7FAFC"/>
        <circle cx="60" cy="150" r="15" fill="#4A5568"/>
        <circle cx="140" cy="150" r="15" fill="#4A5568"/>
      `);
    case 'duck':
      return baseSvg(`
        <circle cx="100" cy="90" r="50" fill="#FBBF24"/>
        <path d="M120 80 Q150 60 150 100 Q150 130 120 110 Z" fill="#FBBF24"/>
        <path d="M130 90 Q160 100 130 110 Z" fill="#D97706"/>
        <circle cx="85" cy="85" r="5" fill="#000"/>
      `);
    case 'egg':
      return baseSvg(`
        <ellipse cx="100" cy="100" rx="50" ry="70" fill="#F7FAFC"/>
        <path d="M80 80 Q100 90 120 80" stroke="#D1D5DB" stroke-width="3" fill="none"/>
        <path d="M80 120 Q100 110 120 120" stroke="#D1D5DB" stroke-width="3" fill="none"/>
      `);
    case 'frog':
      return baseSvg(`
        <circle cx="100" cy="130" r="70" fill="#22C55E"/>
        <circle cx="70" cy="80" r="25" fill="#22C55E"/>
        <circle cx="130" cy="80" r="25" fill="#22C55E"/>
        <circle cx="70" cy="80" r="8" fill="#000"/>
        <circle cx="130" cy="80" r="8" fill="#000"/>
        <path d="M80 140 Q100 155 120 140" stroke="#000" stroke-width="5" fill="none" stroke-linecap="round"/>
      `);
    case 'grapes':
      return baseSvg(`
        <circle cx="100" cy="70" r="20" fill="#A78BFA"/>
        <circle cx="80" cy="100" r="20" fill="#A78BFA"/>
        <circle cx="120" cy="100" r="20" fill="#A78BFA"/>
        <circle cx="100" cy="130" r="20" fill="#A78BFA"/>
        <circle cx="80" cy="160" r="20" fill="#A78BFA"/>
        <circle cx="120" cy="160" r="20" fill="#A78BFA"/>
        <path d="M100 50 L110 30 L120 60 Z" fill="#22C55E"/>
      `);
    case 'hat':
      return baseSvg(`
        <rect x="50" y="110" width="100" height="30" rx="8" ry="8" fill="#8B4513"/>
        <path d="M50 110 Q70 60 100 80 Q130 60 150 110 Z" fill="#8B4513"/>
        <circle cx="100" cy="125" r="10" fill="#D97706"/>
      `);
    case 'ice':
      return baseSvg(`
        <path d="M100 40 L160 80 L130 120 L170 170 L30 170 L70 120 L40 80 Z" fill="#B0C4DE"/>
        <path d="M100 40 L160 80 L130 120 L170 170 L30 170 L70 120 L40 80 Z" fill="#ADD8E6" opacity="0.7"/>
        <line x1="100" y1="40" x2="100" y2="170" stroke="#ADD8E6" stroke-width="3"/>
        <line x1="30" y1="170" x2="170" y2="170" stroke="#ADD8E6" stroke-width="3"/>
      `);
    case 'juice':
      return baseSvg(`
        <rect x="70" y="60" width="60" height="100" fill="#FBBF24"/>
        <rect x="65" y="50" width="70" height="15" fill="#D97706"/>
        <rect x="75" y="70" width="50" height="80" fill="#D97706" opacity="0.8"/>
        <path d="M70 60 L60 50 L140 50 L130 60 Z" fill="#D97706"/>
      `);
    case 'key':
      return baseSvg(`
        <circle cx="70" cy="100" r="25" fill="#4A5568"/>
        <rect x="95" y="90" width="70" height="20" fill="#4A5568"/>
        <rect x="140" y="90" width="15" height="25" fill="#4A5568"/>
        <rect x="140" y="120" width="15" height="15" fill="#4A5568"/>
        <rect x="140" y="70" width="15" height="10" fill="#4A5568"/>
      `);
    case 'leaf':
      return baseSvg(`
        <path d="M100 40 Q140 70 140 100 Q140 130 100 160 Q60 130 60 100 Q60 70 100 40 Z" fill="#22C55E"/>
        <path d="M100 40 Q100 160 100 160" stroke="#166534" stroke-width="5" fill="none"/>
        <path d="M100 70 L70 90" stroke="#166534" stroke-width="3"/>
        <path d="M100 90 L70 110" stroke="#166534" stroke-width="3"/>
        <path d="M100 70 L130 90" stroke="#166534" stroke-width="3"/>
        <path d="M100 90 L130 110" stroke="#166534" stroke-width="3"/>
      `);
    case 'milk':
      return baseSvg(`
        <rect x="60" y="70" width="80" height="100" rx="8" ry="8" fill="#F7FAFC"/>
        <rect x="60" y="70" width="80" height="20" fill="#A0AEC0"/>
        <text x="100" y="120" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="40" fill="#000000" font-weight="bold">🥛</text>
        <path d="M60 70 L50 60 L150 60 L140 70 Z" fill="#A0AEC0"/>
      `);
    case 'nose':
      return baseSvg(`
        <ellipse cx="100" cy="100" rx="40" ry="60" fill="#FFDBAC"/>
        <circle cx="90" cy="110" r="8" fill="#8B4513"/>
        <circle cx="110" cy="110" r="8" fill="#8B4513"/>
        <path d="M90 120 Q100 135 110 120" stroke="#8B4513" stroke-width="4" fill="none" stroke-linecap="round"/>
      `);
    case 'owl':
      return baseSvg(`
        <circle cx="100" cy="110" r="70" fill="#D97706"/>
        <circle cx="80" cy="85" r="25" fill="#FFFFFF"/>
        <circle cx="120" cy="85" r="25" fill="#FFFFFF"/>
        <circle cx="80" cy="85" r="8" fill="#000"/>
        <circle cx="120" cy="85" r="8" fill="#000"/>
        <path d="M100 100 L90 120 L110 120 Z" fill="#8B4513"/>
        <path d="M100 50 Q80 30 60 50 Q70 70 100 50 Z" fill="#D97706"/>
        <path d="M100 50 Q120 30 140 50 Q130 70 100 50 Z" fill="#D97706"/>
      `);
    case 'pear':
      return baseSvg(`
        <ellipse cx="100" cy="130" rx="50" ry="60" fill="#BFD8B8"/>
        <ellipse cx="100" cy="80" rx="30" ry="40" fill="#BFD8B8"/>
        <path d="M100 40 L110 20 L120 50 Z" fill="#22C55E"/>
        <circle cx="110" cy="45" r="7" fill="#8B4513"/>
      `);
    case 'quilt':
      return baseSvg(`
        <rect x="30" y="30" width="140" height="140" fill="#F472B6"/>
        <rect x="30" y="30" width="70" height="70" fill="#FBBF24"/>
        <rect x="100" y="100" width="70" height="70" fill="#3B82F6"/>
        <rect x="30" y="100" width="70" height="70" fill="#EF4444"/>
        <rect x="100" y="30" width="70" height="70" fill="#10B981"/>
        <line x1="30" y1="100" x2="170" y2="100" stroke="#FFFFFF" stroke-width="5"/>
        <line x1="100" y1="30" x2="100" y2="170" stroke="#FFFFFF" stroke-width="5"/>
      `);
    case 'rose':
      return baseSvg(`
        <path d="M100 100 Q80 80 90 60 Q110 40 130 60 Q120 80 100 100 Z" fill="#EF4444"/>
        <path d="M100 100 Q110 120 130 110 Q140 90 120 80 Q100 60 100 100 Z" fill="#EF4444" opacity="0.8"/>
        <path d="M100 100 Q80 120 70 110 Q60 90 80 80 Q100 60 100 100 Z" fill="#EF4444" opacity="0.8"/>
        <rect x="98" y="130" width="4" height="40" fill="#22C55E"/>
        <path d="M100 135 L80 140 L90 130 Z" fill="#22C55E"/>
      `);
    case 'star':
      return baseSvg(`
        <path d="M100,25 L125,75 L180,80 L140,120 L150,180 L100,150 L50,180 L60,120 L20,80 L75,75 Z" fill="#FBBF24"/>
      `);
    case 'train':
      return baseSvg(`
        <rect x="40" y="90" width="120" height="60" rx="8" ry="8" fill="#A0AEC0"/>
        <rect x="130" y="70" width="30" height="15" fill="#4A5568"/>
        <rect x="45" y="95" width="30" height="30" fill="#4A5568"/>
        <circle cx="60" cy="165" r="15" fill="#000"/>
        <circle cx="140" cy="165" r="15" fill="#000"/>
        <rect x="100" y="90" width="10" height="30" fill="#4A5568"/>
      `);
    case 'up':
      return baseSvg(`
        <path d="M100 30 L130 60 L115 60 L115 170 L85 170 L85 60 L70 60 Z" fill="#22C55E"/>
      `);
    case 'vest':
      return baseSvg(`
        <rect x="40" y="70" width="120" height="100" rx="8" ry="8" fill="#3B82F6"/>
        <path d="M80 70 L100 40 L120 70 Z" fill="#3B82F6"/>
        <path d="M50 70 Q60 80 50 90 Q40 100 50 110 Q60 120 50 130 Q40 140 50 150 Q60 160 50 170 Z" fill="#F7FAFC"/>
        <path d="M150 70 Q140 80 150 90 Q160 100 150 110 Q140 120 150 130 Q160 140 150 150 Q140 160 150 170 Z" fill="#F7FAFC"/>
      `);
    case 'worm':
      return baseSvg(`
        <path d="M40 100 Q70 60 100 100 Q130 140 160 100 Q130 60 100 100 Q70 140 40 100 Z" fill="#22C55E"/>
        <circle cx="170" cy="90" r="8" fill="#000"/>
        <circle cx="160" cy="110" r="5" fill="#EF4444"/>
        <circle cx="140" cy="120" r="5" fill="#EF4444"/>
      `);
    case 'yellow':
      return baseSvg(`
        <circle cx="100" cy="100" r="70" fill="#FBBF24"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Quicksand, sans-serif" font-size="60" fill="#D97706" font-weight="bold">Y</text>
      `);
    case 'zoo':
      return baseSvg(`
        <rect x="30" y="50" width="140" height="100" rx="8" ry="8" fill="#8B4513"/>
        <text x="100" y="100" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="60" fill="#FFFFFF" font-weight="bold">ZOO</text>
        <path d="M40 140 Q60 110 80 140" stroke="#FFFFFF" stroke-width="5" fill="none"/>
        <path d="M120 140 Q140 110 160 140" stroke="#FFFFFF" stroke-width="5" fill="none"/>
        <rect x="50" y="60" width="10" height="90" fill="#FFFFFF"/>
        <rect x="140" y="60" width="10" height="90" fill="#FFFFFF"/>
      `);
    case 'book':
      return baseSvg(`
        <rect x="40" y="60" width="120" height="100" rx="8" ry="8" fill="#3B82F6"/>
        <rect x="45" y="65" width="110" height="90" fill="#F7FAFC"/>
        <line x1="100" y1="65" x2="100" y2="155" stroke="#A0AEC0" stroke-width="3"/>
        <rect x="55" y="75" width="40" height="15" fill="#E2E8F0"/>
        <rect x="55" y="105" width="40" height="15" fill="#E2E8F0"/>
        <rect x="105" y="75" width="40" height="15" fill="#E2E8F0"/>
        <rect x="105" y="105" width="40" height="15" fill="#E2E8F0"/>
      `);
    default:
      // Fallback for any words not specifically handled, larger text for better visual
      return baseSvg(`
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Quicksand, sans-serif" font-size="50" fill="#000000" font-weight="bold">${word}</text>
      `);
  }
};


const generateSvgDataUrl = (word: string) => {
  const svg = getWordVisualSvg(word);
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};


const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.KID);
  const [showParentPanel, setShowParentPanel] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [words, setWords] = useState<PracticeWord[]>([
    { id: '1', word: 'Apple', completed: false },
    { id: '2', word: 'Ball', completed: false },
    { id: '3', word: 'Cat', completed: false },
    { id: '4', word: 'Dog', completed: false },
    { id: '5', word: 'Fish', completed: false },
    { id: '6', word: 'Goat', completed: false },
    { id: '7', word: 'House', completed: false },
    { id: '8', word: 'Igloo', completed: false },
    { id: '9', word: 'Jump', completed: false },
    { id: '10', word: 'Kite', completed: false },
    { id: '11', word: 'Lion', completed: false },
    { id: '12', word: 'Moon', completed: false },
    { id: '13', word: 'Nest', completed: false },
    { id: '14', word: 'Orange', completed: false },
    { id: '15', word: 'Pig', completed: false },
    { id: '16', word: 'Queen', completed: false },
    { id: '17', word: 'Rabbit', completed: false },
    { id: '18', word: 'Sun', completed: false },
    { id: '19', word: 'Tree', completed: false },
    { id: '20', word: 'Umbrella', completed: false },
    { id: '21', word: 'Van', completed: false },
    { id: '22', word: 'Whale', completed: false },
    { id: '23', word: 'Xylophone', completed: false },
    { id: '24', word: 'Yak', completed: false },
    { id: '25', word: 'Zebra', completed: false },
    { id: '26', word: 'Boat', completed: false },
    { id: '27', word: 'Car', completed: false },
    { id: '28', word: 'Duck', completed: false },
    { id: '29', word: 'Egg', completed: false },
    { id: '30', word: 'Frog', completed: false },
    { id: '31', word: 'Grapes', completed: false },
    { id: '32', word: 'Hat', completed: false },
    { id: '33', word: 'Ice', completed: false },
    { id: '34', word: 'Juice', completed: false },
    { id: '35', word: 'Key', completed: false },
    { id: '36', word: 'Leaf', completed: false },
    { id: '37', word: 'Milk', completed: false },
    { id: '38', word: 'Nose', completed: false },
    { id: '39', word: 'Owl', completed: false },
    { id: '40', word: 'Pear', completed: false },
    { id: '41', word: 'Quilt', completed: false },
    { id: '42', word: 'Rose', completed: false },
    { id: '43', word: 'Star', completed: false },
    { id: '44', word: 'Train', completed: false },
    { id: '45', word: 'Up', completed: false },
    { id: '46', word: 'Vest', completed: false },
    { id: '47', word: 'Worm', completed: false },
    { id: '48', word: 'Yellow', completed: false },
    { id: '49', word: 'Zoo', completed: false },
    { id: '50', word: 'Book', completed: false }
  ]);
  const [isActive, setIsActive] = useState(false);
  const [isAvatarSpeaking, setIsAvatarSpeaking] = useState(false);
  const [avatarEmotion, setAvatarEmotion] = useState<'happy' | 'neutral' | 'encouraging' | 'celebrating'>('neutral');
  const [currentTranscription, setCurrentTranscription] = useState('');
  const [buddyMessage, setBuddyMessage] = useState('Tap me to start playing!');
  const [errorStatus, setErrorStatus] = useState<string | null>(null);
  const [currentWordImage, setCurrentWordImage] = useState<string | null>(null); // State to hold the SVG data URL
  const [showWordImage, setShowWordImage] = useState(false); // State to control fade-in/out animation
  const [showInputRipple, setShowInputRipple] = useState(false); // New state for input ripple

  const liveServiceRef = useRef<GeminiLiveService | null>(null); // To hold the service wrapper
  type LiveSessionType = Awaited<ReturnType<GeminiLiveService['connect']>>;
  const liveSessionRef = useRef<LiveSessionType | null>(null); // To hold the actual connected LiveSession

  const audioContextsRef = useRef<{ input: AudioContext; output: AudioContext } | null>(null);
  const outputGainNodeRef = useRef<GainNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const audioSourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  
  // Listen for PWA install prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const installApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  // Initialize Audio Contexts
  const initAudio = async () => {
    if (!audioContextsRef.current) {
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextsRef.current = { input: inputCtx, output: outputCtx };

      // Create and connect the output gain node once
      if (!outputGainNodeRef.current) { 
        outputGainNodeRef.current = outputCtx.createGain();
        outputGainNodeRef.current.connect(outputCtx.destination);
      }
    }
    // Always attempt to resume both contexts
    if (audioContextsRef.current.input.state === 'suspended') {
      await audioContextsRef.current.input.resume();
    }
    if (audioContextsRef.current.output.state === 'suspended') {
      await audioContextsRef.current.output.resume();
    }
  };

  const stopSession = useCallback(async () => {
    setIsActive(false);
    setIsAvatarSpeaking(false);
    setAvatarEmotion('neutral');
    setCurrentWordImage(null); // Reset word image
    setShowWordImage(false); // Reset animation state
    setShowInputRipple(false);
    
    // Stop and clear any ongoing audio playback
    sourcesRef.current.forEach(s => s.stop());
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0; // Reset playback time

    // Disconnect and clean up microphone related nodes
    if (scriptProcessorRef.current) {
        scriptProcessorRef.current.disconnect();
        scriptProcessorRef.current.onaudioprocess = null; // Clear handler
        if (audioContextsRef.current?.input.state === 'running') {
            await audioContextsRef.current.input.suspend(); // Suspend input context if active
        }
        scriptProcessorRef.current = null;
    }
    if (audioSourceNodeRef.current) {
        audioSourceNodeRef.current.disconnect();
        audioSourceNodeRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop()); // Stop all media tracks
      streamRef.current = null;
    }
    
    // Close the Gemini Live session
    if (liveSessionRef.current) {
      liveSessionRef.current.close();
      liveSessionRef.current = null;
    }
    if (liveServiceRef.current) {
        liveServiceRef.current = null; // Clear the service wrapper
    }

    setBuddyMessage('Tap me to start playing!');
  }, []);

  const startSession = async () => {
    setErrorStatus(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Your browser doesn't support microphone access.");
      }

      await initAudio(); // Initialize and ensure contexts are resumed
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Ensure output audio context is resumed by this user gesture
      const outputAudioCtx = audioContextsRef.current!.output;
      if (outputAudioCtx.state !== 'running') {
        console.log("Attempting to resume output AudioContext on user gesture. Current state:", outputAudioCtx.state);
        await outputAudioCtx.resume();
        console.log("Output AudioContext state after resume:", outputAudioCtx.state);
      }

      setIsActive(true);
      setBuddyMessage("I'm ready! Say hello to Buddy to start!");
      setIsAvatarSpeaking(false);
      setAvatarEmotion('neutral');
      setCurrentWordImage(null); // Reset word image
      setShowWordImage(false); // Reset animation state
      setShowInputRipple(false);

      const service = new GeminiLiveService();
      liveServiceRef.current = service; // Store the service wrapper instance

      const systemInstruction = `
        You are 'Buddy', an interactive, cheerful, and patient 3D character and speech therapist for young children.
        
        GOAL:
        Help the child practice these words: ${words.map(w => w.word).join(', ')}.
        
        PROACTIVE RULES:
        1. WAIT FOR CHILD: When the session starts, you MUST wait for the child to speak first. Once the child speaks, greet them warmly and then introduce the *first* word from the practice list. For example, if the child says "hi Buddy", you would respond "Hi there, little friend! My name is Buddy, and I'm so excited to play with you! Let's start with... ${words[0].word}! Can you say ${words[0].word}?"
        2. DOUBLE PROMPT: When asking the child to say a word, ALWAYS say it twice with a slight pause between. (e.g., "Can you say Apple? ... Apple!)
        3. AUTO-REPEAT: If the child is silent for about 5-8 seconds, you MUST proactively repeat the word and encourage them. (e.g., "I'm still waiting! Let's try it again together. Say... Apple!")
        4. PHONETIC HELP: If the child attempts the word but it's not quite right, say "Almost! Let's try again. A-PPL-E. Apple!"
        5. CELEBRATION: If they say it correctly, CELEBRATE with extreme joy. Use words like "Yay!", "Superstar!", "Amazing job!". Then move to the next word automatically.
        6. REPETITION IS KEY: Do not move on until the child has had a successful attempt or at least 3-4 encouraged tries.
        
        TONE:
        - Very high energy, warm, child-friendly.
        - You are a real friend. 
        - Keep sentences short.
      `;

      // Connect to Live API
      const sessionInstance = await service.connect(systemInstruction, {
        onOpen: () => {
          console.log("Gemini Live Session Opened.");
          const inputCtx = audioContextsRef.current!.input;
          audioSourceNodeRef.current = inputCtx.createMediaStreamSource(streamRef.current!);
          scriptProcessorRef.current = inputCtx.createScriptProcessor(4096, 1, 1);
          
          scriptProcessorRef.current.onaudioprocess = (e) => {
            // CRITICAL: Ensure liveSessionRef.current is available before sending audio.
            if (liveSessionRef.current) {
                const inputData = e.inputBuffer.getChannelData(0);
                const l = inputData.length;
                const int16 = new Int16Array(l);
                for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
                liveSessionRef.current.sendRealtimeInput({ // Direct call on LiveSession instance
                    media: {
                        data: encode(new Uint8Array(int16.buffer)),
                        mimeType: 'audio/pcm;rate=16000'
                    }
                });
            } else {
                console.warn("Script processor callback fired but LiveSession not yet available.");
            }
          };
          audioSourceNodeRef.current.connect(scriptProcessorRef.current);
          scriptProcessorRef.current.connect(inputCtx.destination); // Connect to destination
        },
        onAudioOutput: async (base64) => {
          console.log("Received audio base64 from Buddy. Length:", base64.length);
          setIsAvatarSpeaking(true);
          const outCtx = audioContextsRef.current!.output;
          console.log("Output AudioContext state in onAudioOutput (before decode):", outCtx.state);

          if (!outputGainNodeRef.current) {
            console.error("Output gain node is not initialized!");
            setIsAvatarSpeaking(false);
            return;
          }

          if (base64.length === 0) {
            console.warn("Received empty audio base64, skipping playback.");
            setIsAvatarSpeaking(false);
            return;
          }

          try {
            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
            const buffer = await decodeAudioData(decode(base64), outCtx, 24000, 1);
            console.log("Decoded AudioBuffer length:", buffer.length);
            
            if (buffer.length === 0) {
              console.warn("Decoded empty audio buffer, skipping playback.");
              setIsAvatarSpeaking(false);
              return;
            }

            const source = outCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(outputGainNodeRef.current);
            source.addEventListener('ended', () => {
              sourcesRef.current.delete(source);
              if (sourcesRef.current.size === 0) {
                setIsAvatarSpeaking(false);
              }
            });
            
            console.log("Attempting to start audio source at time:", nextStartTimeRef.current, "Current AudioContext time:", outCtx.currentTime, "Output AudioContext state:", outCtx.state);
            source.start(nextStartTimeRef.current);
            nextStartTimeRef.current += buffer.duration;
            sourcesRef.current.add(source);
          } catch (audioError) {
            console.error("Error during audio decoding or playback:", audioError);
            setErrorStatus("Buddy's voice had a little hiccup. Please try again!");
            setIsAvatarSpeaking(false);
          }
        },
        onTranscription: (text, isInput) => {
          if (!isInput) {
            setBuddyMessage(text);
            let foundWordImage: string | null = null;
            for (const practiceWord of words) {
                if (text.toLowerCase().includes(practiceWord.word.toLowerCase())) {
                    foundWordImage = generateSvgDataUrl(practiceWord.word);
                    break;
                }
            }

            // Show word image if a word is detected in Buddy's speech
            if (foundWordImage) {
                if (currentWordImage !== foundWordImage) { // Only update if new image
                    setCurrentWordImage(foundWordImage);
                    setShowWordImage(true); // Trigger fade-in/zoom-in
                }
            }
            // Do NOT hide the image here if no word found. It will be hidden on celebration.

            const lower = text.toLowerCase();
            if (lower.includes('yay') || lower.includes('superstar') || lower.includes('amazing') || lower.includes('great')) { 
              setAvatarEmotion('celebrating');
              if (window.navigator && window.navigator.vibrate) {
                window.navigator.vibrate([100, 50, 100]);
              }
              setTimeout(() => setAvatarEmotion('happy'), 3000);
              
              // Hide word image on celebration
              if (showWordImage) {
                  setShowWordImage(false); // Trigger fade-out/zoom-out
                  // After transition completes, set currentWordImage to null to unmount
                  setTimeout(() => setCurrentWordImage(null), 500); 
              }

            } else if (lower.includes('almost') || lower.includes('try') || lower.includes('again') || lower.includes('can you')) {
              setAvatarEmotion('encouraging');
            } else {
              setAvatarEmotion('happy');
            }
          } else {
            setCurrentTranscription(text);
            setShowInputRipple(true);
            setTimeout(() => {
              setShowInputRipple(false);
            }, 1200);
          }
        },
        onInterrupted: () => {
          console.log("Buddy's speech interrupted.");
          sourcesRef.current.forEach(s => s.stop());
          sourcesRef.current.clear();
          setIsAvatarSpeaking(false);
        },
        onTurnComplete: () => {
          console.log("Buddy's turn complete.");
          setCurrentTranscription('');
          
          // No longer delay clearing the image here, it's handled on celebration
          // Delay clearing the image to ensure it's visible after Buddy finishes speaking
          // setTimeout(() => {
          //   setCurrentWordImage(null); 
          // }, 2000);

          setIsAvatarSpeaking(false);
          setAvatarEmotion('neutral');
          // Buddy's message should be set by the model's output, not a generic reset here.
          // This prevents overriding specific instructions Buddy might have given.
        },
        onError: (err) => {
          console.error("Gemini Session Error:", err);
          setErrorStatus("Buddy needs to reset. Let's try again!");
          stopSession();
        },
        onClose: () => {
            console.log("Gemini Live Session Closed.");
            stopSession();
        }
      });
      liveSessionRef.current = sessionInstance; // Store the resolved LiveSession instance

    } catch (err: any) {
      console.error("Failed to start session:", err);
      setIsActive(false);
      setErrorStatus("Could not start. Check your microphone!");
      setIsAvatarSpeaking(false);
    }
  };

  const handleToggleSession = () => {
    if (window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(20);
    }
    if (isActive) stopSession();
    else startSession();
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-between p-4 md:p-6 bg-gradient-to-b from-blue-50 to-white select-none">
      {/* Header */}
      <div className="w-full max-w-2xl flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg">B</div>
          <h1 className="text-xl md:text-2xl font-bold text-blue-900">BuddyTalk</h1>
        </div>
      </div>

      {/* Main Avatar Section */}
      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-md gap-4 md:gap-8">
        
        {/* Status Indicator */}
        {isActive && (
          <div className="flex items-center gap-2 px-5 py-2 bg-white rounded-full shadow-lg border border-blue-50">
            <div className={`w-3 h-3 rounded-full ${isAvatarSpeaking ? 'bg-blue-500 animate-pulse' : 'bg-green-500 animate-ping'}`}></div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              {isAvatarSpeaking ? 'Buddy is Talking' : 'Buddy is Listening'}
            </span>
          </div>
        )}

        <div className="relative group cursor-pointer active:scale-95 transition-transform" onClick={handleToggleSession}>
          <Avatar isSpeaking={isAvatarSpeaking} emotion={avatarEmotion} showInputRipple={showInputRipple} />
          
          {!isActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-blue-500/5 rounded-full animate-pulse group-hover:bg-blue-500/10 transition-all">
              <div className="bg-white rounded-full p-6 shadow-2xl border-4 border-blue-50">
                 <svg className="w-14 h-14 text-blue-600 translate-x-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
              </div>
            </div>
          )}
        </div>

        {/* Word Visual Aid */}
        {currentWordImage && (
          <div className="absolute bottom-20 md:bottom-24 left-1/2 -translate-x-1/2 z-20">
            <img
              src={currentWordImage}
              alt="Word visual aid"
              className={`w-48 h-48 md:w-64 md:h-64 object-cover rounded-2xl shadow-xl border-4 border-white transition-all duration-500 ease-out 
                          ${showWordImage ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}
            />
          </div>
        )}

        {/* Message Bubble */}
        <div className="bg-white p-6 md:p-8 rounded-[40px] shadow-2xl border-4 border-blue-50 w-full relative bouncy">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-8 h-8 bg-white rotate-45 border-l-4 border-t-4 border-blue-50"></div>
          
          {errorStatus ? (
            <div className="text-center px-2">
              <p className="text-red-500 font-black mb-1">Oh no!</p>
              <p className="text-sm text-gray-600 mb-4">{errorStatus}</p>
              <button 
                onClick={handleToggleSession}
                className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg"
              >
                Reset Buddy
              </button>
            </div>
          ) : (
            <p className="text-xl md:text-3xl text-center font-bold text-blue-900 leading-tight">
              {buddyMessage || "Ready to play?"}
            </p>
          )}
          
          {currentTranscription && isActive && !isAvatarSpeaking && !errorStatus && (
             <div className="mt-5 flex items-center justify-center gap-2">
                <span className="text-[10px] text-blue-200 font-bold uppercase tracking-widest">Buddy heard:</span>
                <span className="text-sm text-blue-400 font-medium italic">"{currentTranscription}"</span>
             </div>
          )}
        </div>
      </div>

      {/* Control Bar */}
      <div className="w-full max-w-4xl p-4 md:p-6 flex items-center justify-center z-10">
          <button 
            onClick={handleToggleSession}
            className={`w-full md:w-auto px-10 py-4 md:py-5 rounded-[24px] font-black text-xl shadow-2xl transition-all transform active:scale-90 border-b-8 whitespace-nowrap ${isActive ? 'bg-red-500 hover:bg-red-600 border-red-700 text-white' : 'bg-green-500 hover:bg-green-600 border-green-700 text-white'}`}
          >
            {isActive ? 'Stop' : 'Play'}
          </button>
      </div>

      {/* Confetti Overlay */}
      {avatarEmotion === 'celebrating' && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {[...Array(30)].map((_, i) => (
            <div 
              key={i}
              className="absolute animate-bounce"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                color: ['#FBBF24', '#3B82F6', '#EF4444', '#10B981', '#A78BFA', '#F472B6'][i % 6],
                fontSize: `${Math.random() * 25 + 15}px`,
                animationDelay: `${Math.random() * 2}s`,
                opacity: 0.9
              }}
            >
              {['★', '♥', '●', '♦', '✦', '✿'][i % 6]}
            </div>
          ))}
        </div>
      )}

      {/* Parent Panel Modal */}
      {showParentPanel && (
        <ParentPanel 
          words={words}
          onUpdateWord={(updatedWord) => setWords(prev => prev.map(w => w.id === updatedWord.id ? updatedWord : w))}
          onClose={() => setShowParentPanel(false)}
          onInstall={installApp}
          canInstall={!!deferredPrompt}
          onGenerateWordVisual={generateSvgDataUrl}
        />
      )}
    </div>
  );
};

export default App;