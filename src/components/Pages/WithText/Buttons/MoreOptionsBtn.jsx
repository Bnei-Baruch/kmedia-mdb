import ToolbarBtnTooltip from './ToolbarBtnTooltip';

const MoreOptionsBtn = () => (
  <ToolbarBtnTooltip
    textKey="more-buttons"
    className="circular"
    icon={<span className="material-symbols-outlined" data-icon="more_vert" aria-hidden="true" />}
  />
);

export default MoreOptionsBtn;
