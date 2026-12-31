import ToolbarBtnTooltip from './ToolbarBtnTooltip';

const PrintBtn = () => {

  const handlePrint = () => window.print();

  return (
    <ToolbarBtnTooltip
      textKey="print"
      icon={<span className="material-symbols-outlined" data-icon="print" aria-hidden="true" />}
      onClick={handlePrint}
      className="hidden xl:block"
    />
  );
};

export default PrintBtn;
