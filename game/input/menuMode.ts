import { useUiStore } from '../store/uiStore';

/**
 * While a menu (job board, services) is open it owns the input: keys and D-pad emit menu
 * actions instead of their driving actions, and the truck gets no throttle, brake or
 * steering.
 */
export function isMenuMode(): boolean {
  const ui = useUiStore.getState();
  return ui.jobBoardOpen || ui.servicesOpen;
}
