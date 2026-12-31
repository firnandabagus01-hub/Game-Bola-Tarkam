/** Decide whether a teammate must yield a committed ball to its committed receiver. */
export function shouldBlockCommittedTeammate(
  passActive: boolean,
  receiverAvailable: boolean,
  isPasser: boolean,
  isReceiver: boolean,
  ballStillFast: boolean,
): boolean {
  if (!passActive || !receiverAvailable) return false;
  return isPasser || (!isReceiver && ballStillFast);
}
