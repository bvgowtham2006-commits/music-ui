const audio = document.getElementById('audio-element');
const playBtn = document.getElementById('play-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const playIcon = document.getElementById('play-icon');

const progressBar = document.getElementById('progress-bar');
const currentTimeEl = document.getElementById('current-time');
const durationEl = document.getElementById('duration');

const albumArt = document.getElementById('album-art');
const albumArtContainer = document.querySelector('.album-art-container');
const trackName = document.getElementById('track-name');
const artistName = document.getElementById('artist-name');
const loadingSpinner = document.getElementById('loading-spinner');

const playlistContainer = document.getElementById('playlist-container');
const playlistToggleBtn = document.getElementById('playlist-toggle-btn');
const closePlaylistBtn = document.getElementById('close-playlist-btn');
const playlistList = document.getElementById('playlist');

let songs = [];
let currentSongIndex = 0;
let isPlaying = false;

// Format time from seconds to mm:ss
function formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// Fetch songs from iTunes Search API
async function fetchSongs() {
    try {
        loadingSpinner.classList.remove('hidden');
        albumArt.style.opacity = '0.5';
        
        // Searching for popular/upbeat tracks
        const term = "pop hits";
        const limit = 20;
        const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&limit=${limit}&entity=song`);
        const data = await response.json();
        
        // Filter out songs without previews
        songs = data.results.filter(song => song.previewUrl).map(song => ({
            title: song.trackName,
            artist: song.artistName,
            // Make URL https to avoid mixed content just in case
            cover: song.artworkUrl100.replace('100x100', '600x600').replace('http://', 'https://'), 
            audioUrl: song.previewUrl
        }));

        if (songs.length > 0) {
            renderPlaylist();
            loadSong(currentSongIndex);
        } else {
            trackName.textContent = "No songs found";
            artistName.textContent = "Try another search";
        }
    } catch (error) {
        console.error("Error fetching songs:", error);
        trackName.textContent = "Error loading songs";
        artistName.textContent = "Check console";
    } finally {
        loadingSpinner.classList.add('hidden');
        albumArt.style.opacity = '1';
    }
}

function loadSong(index) {
    if (index < 0 || index >= songs.length) return;
    
    currentSongIndex = index;
    const song = songs[index];
    
    trackName.textContent = song.title;
    artistName.textContent = song.artist;
    albumArt.src = song.cover;
    audio.src = song.audioUrl;
    
    // Reset progress details
    progressBar.value = 0;
    currentTimeEl.textContent = "0:00";
    durationEl.textContent = "0:30"; // iTunes previews are usually 30s
    
    updatePlaylistHighlight();
    
    // Auto-play if it was already playing before loading a new song
    if (isPlaying) {
        audio.play().catch(e => console.error(e));
    }
}

function playSong() {
    isPlaying = true;
    playIcon.classList.remove('fa-play');
    playIcon.classList.add('fa-pause');
    albumArtContainer.classList.add('playing');
    audio.play().catch(e => {
        console.error("Playback failed", e);
        // Reset to pause state if auto-play was blocked
        isPlaying = false;
        playIcon.classList.add('fa-play');
        playIcon.classList.remove('fa-pause');
        albumArtContainer.classList.remove('playing');
    });
}

function pauseSong() {
    isPlaying = false;
    playIcon.classList.remove('fa-pause');
    playIcon.classList.add('fa-play');
    albumArtContainer.classList.remove('playing');
    audio.pause();
}

function togglePlay() {
    if (isPlaying) {
        pauseSong();
    } else {
        playSong();
    }
}

function prevSong() {
    currentSongIndex--;
    if (currentSongIndex < 0) {
        currentSongIndex = songs.length - 1; // loop back to the end
    }
    loadSong(currentSongIndex);
    if(isPlaying) playSong();
}

function nextSong() {
    currentSongIndex++;
    if (currentSongIndex >= songs.length) {
        currentSongIndex = 0; // loop back to start
    }
    loadSong(currentSongIndex);
    if(isPlaying) playSong();
}

function updateProgress(e) {
    const { duration, currentTime } = e.srcElement;
    if (isNaN(duration)) return;
    
    const progressPercent = (currentTime / duration) * 100;
    progressBar.value = progressPercent;
    
    currentTimeEl.textContent = formatTime(currentTime);
}

function setProgress(e) {
    // The range input uses value from 0-100.
    const progressPercent = e.target.value;
    const { duration } = audio;
    if(!isNaN(duration)) {
        audio.currentTime = (progressPercent / 100) * duration;
    }
}

function renderPlaylist() {
    playlistList.innerHTML = '';
    songs.forEach((song, index) => {
        const li = document.createElement('li');
        li.classList.add('playlist-item');
        li.innerHTML = `
            <img src="${song.cover}" alt="Cover">
            <div class="playlist-item-info">
                <div class="playlist-item-title">${song.title}</div>
                <div class="playlist-item-artist">${song.artist}</div>
            </div>
            ${index === currentSongIndex ? '<i class="fa-solid fa-volume-high" style="color: var(--secondary-color);"></i>' : ''}
        `;
        li.addEventListener('click', () => {
            loadSong(index);
            playSong();
            // Optional: hide playlist on mobile when song is selected
            if(window.innerWidth < 768) {
                playlistContainer.classList.remove('active');
            }
        });
        playlistList.appendChild(li);
    });
}

function updatePlaylistHighlight() {
    const items = document.querySelectorAll('.playlist-item');
    items.forEach((item, index) => {
        item.classList.remove('active-item');
        // Update the playing icon
        const icon = item.querySelector('.fa-volume-high');
        if (icon) icon.remove();
        
        if (index === currentSongIndex) {
            item.classList.add('active-item');
            item.innerHTML += '<i class="fa-solid fa-volume-high" style="color: var(--secondary-color);"></i>';
        }
    });
}

// Media session API for system media controls
function updateMediaSession() {
    if ('mediaSession' in navigator && songs[currentSongIndex]) {
        const song = songs[currentSongIndex];
        navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title,
            artist: song.artist,
            album: 'Aero Music Player', // Optional
            artwork: [
                { src: song.cover, sizes: '600x600', type: 'image/jpeg' }
            ]
        });

        navigator.mediaSession.setActionHandler('play', playSong);
        navigator.mediaSession.setActionHandler('pause', pauseSong);
        navigator.mediaSession.setActionHandler('previoustrack', prevSong);
        navigator.mediaSession.setActionHandler('nexttrack', nextSong);
    }
}

// Hook into loadSong to update media session 
const originalLoadSong = loadSong;
loadSong = function(index) {
    originalLoadSong(index);
    updateMediaSession();
}

// Event Listeners
playBtn.addEventListener('click', togglePlay);
prevBtn.addEventListener('click', prevSong);
nextBtn.addEventListener('click', nextSong);
audio.addEventListener('timeupdate', updateProgress);
audio.addEventListener('ended', nextSong);
progressBar.addEventListener('input', setProgress);

playlistToggleBtn.addEventListener('click', () => {
    playlistContainer.classList.add('active');
});
closePlaylistBtn.addEventListener('click', () => {
    playlistContainer.classList.remove('active');
});

// Initialize
fetchSongs();
