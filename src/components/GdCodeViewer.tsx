import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { triggerDownload } from '../lib/zipBuilder';

interface GdCodeViewerProps {
  filename: string;
  code: string;
}

type TokenKind = 'plain' | 'comment' | 'string' | 'keyword' | 'annotation' | 'type' | 'number' | 'func';

interface Token {
  kind: TokenKind;
  value: string;
}

const KEYWORDS = new Set([
  'extends', 'class_name', 'func', 'var', 'const', 'enum', 'signal', 'return',
  'if', 'elif', 'else', 'for', 'while', 'match', 'in', 'and', 'or', 'not',
  'true', 'false', 'null', 'pass', 'continue', 'break', 'is', 'as', 'self', 'static',
]);

const TYPES = new Set([
  'void', 'bool', 'int', 'float', 'String', 'StringName', 'Vector2', 'Vector3',
  'Color', 'Array', 'Dictionary', 'PackedInt32Array', 'PackedStringArray',
  'PackedScene', 'Node', 'Node3D', 'Area3D', 'RigidBody3D', 'CharacterBody3D',
  'Camera3D', 'MeshInstance3D', 'CollisionShape3D', 'CylinderShape3D',
  'GPUParticles3D', 'Marker3D', 'Tween', 'SceneTree', 'StandardMaterial3D',
  'RefCounted', 'PlayerController', 'BallController', 'MatchController',
  'SkillRing', 'CameraFollow', 'GameConstants', 'MatchContracts',
]);

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Comments
    if (ch === '#') {
      tokens.push({ kind: 'comment', value: line.slice(i) });
      break;
    }

    // String / StringName literals
    if (ch === '"' || (ch === '&' && line[i + 1] === '"')) {
      const start = i;
      if (ch === '&') i++;
      i++; // skip opening quote
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && i + 1 < line.length) i += 2;
        else i++;
      }
      if (i < line.length) i++;
      tokens.push({ kind: 'string', value: line.slice(start, i) });
      continue;
    }

    // Annotations (@export, @onready, etc.)
    if (ch === '@') {
      const start = i;
      i++;
      while (i < line.length && /[A-Za-z0-9_]/.test(line[i])) i++;
      tokens.push({ kind: 'annotation', value: line.slice(start, i) });
      continue;
    }

    // Numbers (including hex and bitshifts left alone)
    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < line.length && /[0-9._]/.test(line[i])) i++;
      tokens.push({ kind: 'number', value: line.slice(start, i) });
      continue;
    }

    // Identifiers / keywords / types / function calls
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < line.length && /[A-Za-z0-9_]/.test(line[i])) i++;
      const word = line.slice(start, i);
      if (KEYWORDS.has(word)) {
        tokens.push({ kind: 'keyword', value: word });
      } else if (TYPES.has(word)) {
        tokens.push({ kind: 'type', value: word });
      } else if (line[i] === '(') {
        tokens.push({ kind: 'func', value: word });
      } else {
        tokens.push({ kind: 'plain', value: word });
      }
      continue;
    }

    tokens.push({ kind: 'plain', value: ch });
    i++;
  }

  return tokens;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-[#EAE4DB]',
  comment: 'text-[#7F766D] italic',
  string: 'text-[#E8B86B]',
  keyword: 'text-[#E86E50] font-medium',
  annotation: 'text-[#D692C8]',
  type: 'text-[#6EC5A0]',
  number: 'text-[#89B7E5]',
  func: 'text-[#F3EFE8]',
};

export function GdCodeViewer({ filename, code }: GdCodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => {
    return code.replace(/\t/g, '    ').split('\n').map((l) => tokenizeLine(l));
  }, [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, filename);
  };

  return (
    <div className="flex flex-col h-full min-h-0 rounded-lg border border-[#2D2925] bg-[#13110F] overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-[#2D2925] bg-[#181614] shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono text-[#CFC8BE]">
          <span className="truncate font-medium text-[#F3EFE8]">{filename}</span>
          <span className="text-[#6F675E]" aria-hidden="true">·</span>
          <span className="tabular-nums text-[#8F877D] whitespace-nowrap">{lines.length} baris</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#35302B] bg-[#211E1B] text-[#F3EFE8] hover:border-[#D95333]/60 hover:bg-[#282420] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#6EC5A0]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#35302B] bg-[#211E1B] text-[#CFC8BE] hover:text-[#F3EFE8] hover:border-[#4B443C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh .gd</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto tarkam-scroll py-3 text-[12.5px] leading-[1.6] font-mono select-text">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((tokens, idx) => (
              <tr key={idx} className="hover:bg-white/[0.025]">
                <td className="w-12 pl-3 pr-4 text-right text-[#59524B] select-none align-top tabular-nums">
                  {idx + 1}
                </td>
                <td className="pr-4 whitespace-pre align-top">
                  {tokens.length === 0 ? ' ' : tokens.map((tok, ti) => (
                    <span key={ti} className={TOKEN_CLASSES[tok.kind]}>
                      {tok.value}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
