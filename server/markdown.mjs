export function generateContextMarkdown(board, author = 'Human') {
  const lines = [];
  lines.push(`# Frameboard Context: ${board.title || board.id}`);
  lines.push('');
  lines.push(`- **Board ID**: \`${board.id}\``);
  lines.push(`- **Updated**: ${new Date().toISOString()}`);
  lines.push(`- **Total Cards**: ${(board.cards || []).length}`);
  lines.push(`- **Total Arrows**: ${(board.arrows || []).length}`);
  lines.push(`- **Total Redline Strokes**: ${(board.strokes || []).length}`);
  const allThreads = board.threads || [];
  const openThreads = allThreads.filter((t) => (t.status || 'open') === 'open');
  const resolvedThreads = allThreads.filter((t) => t.status === 'resolved');
  if (allThreads.length > 0) {
    lines.push(
      `- **Threads**: ${openThreads.length} abertas / ${resolvedThreads.length} resolvidas`
    );
  }
  lines.push('');

  const sections = (board.cards || []).filter((c) => c.type === 'section');
  const notes = (board.cards || []).filter((c) => c.type === 'note');
  const humanNotes = notes.filter((n) => (n.role || 'human') === 'human');
  const todoNotes = notes.filter((n) => n.role === 'todo');
  const decisionNotes = notes.filter((n) => n.role === 'decision');
  const agentNotes = notes.filter((n) => n.role === 'agent');

  const findSectionFor = (card) => {
    for (const s of sections) {
      if (
        card.x >= s.x &&
        card.x <= s.x + s.w &&
        card.y >= s.y &&
        card.y <= s.y + s.h
      ) {
        return s.title || s.id;
      }
    }
    return 'Geral';
  };

  if (humanNotes.length > 0) {
    lines.push(`## Notas de ${author} (Feedback / Direção)`);
    for (const n of humanNotes) {
      lines.push(
        `- **[${findSectionFor(n)}]** ${n.title ? `**${n.title}**: ` : ''}${String(n.text || '').replace(/\n+/g, ' ')}`
      );
    }
    lines.push('');
  }

  if (todoNotes.length > 0) {
    lines.push('## Itens de Polimento / Pendências');
    for (const n of todoNotes) {
      lines.push(
        `- **[${findSectionFor(n)}]** ${n.title ? `**${n.title}**: ` : ''}${String(n.text || '').replace(/\n+/g, ' ')}`
      );
    }
    lines.push('');
  }

  if (decisionNotes.length > 0) {
    lines.push('## Decisões Aprovadas');
    for (const n of decisionNotes) {
      lines.push(
        `- **[${findSectionFor(n)}]** ${n.title ? `**${n.title}**: ` : ''}${String(n.text || '').replace(/\n+/g, ' ')}`
      );
    }
    lines.push('');
  }

  if (agentNotes.length > 0) {
    lines.push('## Notas e Perguntas do Agente');
    for (const n of agentNotes) {
      lines.push(
        `- **[${findSectionFor(n)}]** ${n.title ? `**${n.title}**: ` : ''}${String(n.text || '').replace(/\n+/g, ' ')}`
      );
    }
    lines.push('');
  }

  const markedCards = [];
  for (const stroke of board.strokes || []) {
    if (!stroke.points || stroke.points.length === 0) continue;
    const xs = stroke.points.map((p) => p.x);
    const ys = stroke.points.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const hit = (board.cards || []).find(
      (c) =>
        c.type !== 'section' &&
        cx >= c.x &&
        cx <= c.x + c.w &&
        cy >= c.y &&
        cy <= c.y + c.h
    );
    if (hit) {
      markedCards.push({ card: hit, color: stroke.color || '#e11d48' });
    }
  }

  if (markedCards.length > 0) {
    lines.push('## Cards com Marcação / Rabisco (Redline)');
    const seen = new Set();
    for (const m of markedCards) {
      const key = `${m.card.id}:${m.color}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(
        `- **${m.card.title || m.card.id}** (\`${m.card.src || m.card.type}\`) — marcado com traço \`${m.color}\` na seção **${findSectionFor(m.card)}**`
      );
    }
    lines.push('');
  }

  if (openThreads.length > 0) {
    lines.push('## Threads Abertas');
    for (const t of openThreads) {
      let anchorDesc = 'Canvas';
      if (t.anchor?.type === 'card') {
        const c = (board.cards || []).find((card) => card.id === t.anchor.cardId);
        anchorDesc = c
          ? `Card **${c.title || c.id}** (\`${c.id}\`) na seção **${findSectionFor(c)}**`
          : `Card \`${t.anchor.cardId}\``;
      } else if (t.anchor?.type === 'point') {
        const fake = { x: t.anchor.x, y: t.anchor.y };
        anchorDesc = `Pin (${t.anchor.x}, ${t.anchor.y}) na seção **${findSectionFor(fake)}**`;
      }
      lines.push(`### ${t.title || `Thread \`${t.id}\``} (\`${t.id}\`) — ${anchorDesc}`);
      for (const m of t.messages || []) {
        lines.push(
          `- **${m.author || (m.role === 'agent' ? 'Agente' : author)}** *(${m.role})*: ${String(m.text || '').replace(/\n+/g, ' ')}`
        );
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}
