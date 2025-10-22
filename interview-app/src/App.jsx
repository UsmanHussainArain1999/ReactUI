import React, { useState, useCallback } from "react";

export default function FixRejectMatcher() {
  const [input, setInput] = useState("");
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const parseFixLine = (line) => {
    const parts = line.split(":");
    const payload =
      parts.length > 1 ? parts.slice(1).join(":").trim() : line.trim();
    const normalized = payload.replace(/\u0001/g, "|");
    const tokens = normalized.split("|").filter(Boolean);
    const tags = {};
    tokens.forEach((tok) => {
      const [key, value] = tok.split("=");
      if (key && value) tags[key.trim()] = value.trim();
    });
    //debugger;
    return tags;
  };

  const parseAll = (text) => {
    const lines = text.split(/\r?\n/).filter((l) => l.includes("8=FIX"));
    return lines.map((line) => ({ raw: line, tags: parseFixLine(line) }));
  };

  const handleParse = () => {
    try {
      const messages = parseAll(input);
      const execs = {};
      messages.forEach((m) => {
        if (m.tags["35"] === "8" && m.tags["34"]) {
          execs[m.tags["34"]] = m;
        }
      });

      //debugger;
      const rejects = messages.filter((m) => m.tags["35"] === "3");
      const results = rejects.map((r) => {
        const ref = r.tags["45"];
        return {
          reject: r,
          ref,
          original: ref && execs[ref] ? execs[ref] : null,
        };
      });
      //  debugger;
      //  console.log('Found matches:', results)
      setMatches(results);
      setError(null);
    } catch (e) {
      // debugger;
      setError("Parsing failed: " + e.message);
    }
  };

  // Read file content
  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setInput(ev.target.result);
    reader.readAsText(file);
  };

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">FIX Reject Analyzer</h1>
      <p className="text-gray-600 mb-3 text-sm">
        Drag & drop a FIX log file or upload manually to detect{" "}
        <code>35=3</code> Reject messages and match them to their original{" "}
        <code>35=8</code> Execution Reports using tag <code>45</code>.
      </p>

      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-md p-6 text-center mb-4 transition-colors ${
          dragActive
            ? "border-indigo-600 bg-indigo-50"
            : "border-gray-300 bg-gray-50"
        }`}
      >
        <p className="text-sm text-gray-700 mb-2">
          {dragActive
            ? "Drop your .log file here..."
            : "Drag & drop a .log file here or click below to upload"}
        </p>
        <input
          type="file"
          accept=".txt,.log"
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="mx-auto"
        />
      </div>

      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={8}
        className="w-full border rounded p-2 font-mono text-xs mb-3"
        placeholder="Paste FIX log content here or upload file"
      />

      <button
        onClick={handleParse}
        className="px-4 py-2 bg-indigo-600 text-white rounded"
      >
        Analyze
      </button>

      {error && <div className="mt-4 text-red-600">{error}</div>}

      {matches.length > 0 && (
        <div className="mt-6 space-y-4">
          <h2 className="text-lg font-semibold">
            Reject Matches ({matches.length})
          </h2>
          {matches.map((m, i) => (
            <div key={i} className="border rounded-lg p-4 shadow-sm bg-white">
              <div className="flex justify-between mb-2">
                <div className="text-sm font-semibold text-red-600">
                  Reject Message (35=3)
                </div>
                <div className="text-xs text-gray-500">
                  RefSeq (45): {m.ref || "—"}
                </div>
              </div>
              <pre className="bg-red-50 text-xs p-2 rounded mb-2 overflow-x-auto">
                {m.reject.raw}
              </pre>

              {m.original ? (
                <>
                  <div className="text-sm font-semibold text-blue-600">
                    Matched Original (35=8)
                  </div>
                  <pre className="bg-blue-50 text-xs p-2 rounded overflow-x-auto">
                    {m.original.raw}
                  </pre>
                </>
              ) : (
                <div className="text-xs text-orange-600">
                  No matching 35=8 message found for RefSeq {m.ref}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {matches.length === 0 && !error && (
        <p className="mt-4 text-sm text-gray-500">
          No reject messages (35=3) found yet. Try uploading a FIX log that
          includes rejects.
        </p>
      )}
    </div>
  );
}
