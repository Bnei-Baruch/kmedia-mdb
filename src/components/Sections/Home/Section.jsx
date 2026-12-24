
const Section = ({ title, children, className }) =>
  <div className={className}>
    <div className="homepage__section__iconsrow flex flex-col items-center">
      <div className="iconsTitleRow flex justify-center w-full">
        <div className="iconsTitle">{title}</div>
      </div>
      <div className="w-full py-4">
        {children}
      </div>
    </div>
  </div>;

export default Section;
