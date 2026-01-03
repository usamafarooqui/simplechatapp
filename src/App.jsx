import { useEffect, useRef, useState } from 'react';
import { connectWS } from './ws';


export default function App() {
  const timer = useRef(null);
  const socket = useRef(null);
  const [userName, setUserName] = useState('');
  const [showNamePopup, setShowNamePopup] = useState(true);
  const [inputName, setInputName] = useState('');
  const [typers, setTypers] = useState([]);

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');

  useEffect(() => {
    socket.current = connectWS();

    socket.current.on('connect', () => {
      socket.current.on('roomNotice', (userName) => {
        console.log(`${userName} joined to group!`);
      });

      socket.current.on('chatMessage', (msg) => {
        // push to existing messages list
        console.log('msg', msg);
        setMessages((prev) => [...prev, msg]);
      });

      socket.current.on('typing', (userName) => {
        setTypers((prev) => {
          const isExist = prev.find((typer) => typer === userName);
          if (!isExist) {
            return [...prev, userName];
          }

          return prev;
        });
      });

      socket.current.on('stopTyping', (userName) => {
        setTypers((prev) => prev.filter((typer) => typer !== userName));
      });
    });

    return () => {
      socket.current.off('roomNotice');
      socket.current.off('chatMessage');
      socket.current.off('typing');
      socket.current.off('stopTyping');
    };
  }, []);

  useEffect(() => {
    if (text) {
      socket.current.emit('typing', userName);
      clearTimeout(timer.current);
    }

    timer.current = setTimeout(() => {
      socket.current.emit('stopTyping', userName);
    }, 1000);

    return () => {
      clearTimeout(timer.current);
    };
  }, [text, userName]);

  // FORMAT TIMESTAMP TO HH:MM FOR MESSAGES
  function formatTime(ts) {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  // SUBMIT NAME TO GET STARTED, OPEN CHAT WINDOW WITH INITIAL MESSAGE
  function handleNameSubmit(e) {
    e.preventDefault();
    const trimmed = inputName.trim();
    if (!trimmed) return;

    // join room
    socket.current.emit('joinRoom', trimmed);

    setUserName(trimmed);
    setShowNamePopup(false);
  }

  // SEND MESSAGE FUNCTION
  function sendMessage() {
    const t = text.trim();
    if (!t) return;

    // USER MESSAGE
    const msg = {
      id: Date.now(),
      sender: userName,
      text: t,
      ts: Date.now(),
    };
    setMessages((m) => [...m, msg]);

    // emit
    socket.current.emit('chatMessage', msg);

    setText('');
  }

  // HANDLE ENTER KEY TO SEND MESSAGE
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-black p-4 font-inter text-white">

      {/* ENTER NAME POPUP */}
      {showNamePopup && (
        <div className="fixed inset-0 flex items-center justify-center z-40 backdrop-blur-sm bg-black/60">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl max-w-md w-full p-6">
            <h1 className="text-xl font-semibold">Enter your name</h1>
            <p className="text-sm text-zinc-400 mt-1">
              This will be used to identify you in the chat
            </p>

            <form onSubmit={handleNameSubmit} className="mt-4">
              <input
                autoFocus
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 outline-none focus:ring-2 focus:ring-green-500 placeholder-zinc-500"
                placeholder="Your name"
              />

              <button
                type="submit"
                className="mt-4 w-full py-2 rounded-lg bg-green-500 hover:bg-green-600 transition font-medium">
                Continue
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CHAT WINDOW */}
      {!showNamePopup && (
        <div className="w-full max-w-2xl h-[90vh] bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl flex flex-col overflow-hidden">

          {/* HEADER */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-zinc-800">
            <div className="h-10 w-10 rounded-full bg-green-500 flex items-center justify-center font-semibold text-black">
              R
            </div>

            <div className="flex-1">
              <div className="text-sm font-medium">Realtime group chat</div>
              {typers.length > 0 && (
                <div className="text-xs text-zinc-400">
                  {typers.join(', ')} typing...
                </div>
              )}
            </div>

            <div className="text-xs text-zinc-400">
              Signed in as{' '}
              <span className="text-white font-medium capitalize">
                {userName}
              </span>
            </div>
          </div>

          {/* MESSAGES */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-zinc-950">
            {messages.map((m) => {
              const mine = m.sender === userName;

              return (
                <div
                  key={m.id}
                  className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] px-4 py-2 rounded-2xl text-sm shadow-md ${mine
                        ? 'bg-green-500 text-black rounded-br-sm'
                        : 'bg-zinc-800 text-white rounded-bl-sm'
                      }`}
                  >
                    <div className="whitespace-pre-wrap break-words">
                      {m.text}
                    </div>

                    <div className="flex justify-between items-center mt-1 text-[11px] opacity-70">
                      <span className="font-medium">{m.sender}</span>
                      <span>{formatTime(m.ts)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* INPUT */}
          <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900">
            <div className="flex items-center gap-3 bg-zinc-800 rounded-full px-3 py-2">
              <textarea
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                className="flex-1 resize-none bg-transparent text-sm outline-none placeholder-zinc-500"
              />

              <button
                onClick={sendMessage}
                className="bg-green-500 hover:bg-green-600 transition text-black px-4 py-2 rounded-full text-sm font-medium">
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

  );
}