import CopyWithPopupBtn from '../../../../shared/CopyWithPopupBtn';

const NoteCopyBtn = ({ text }) => (
  <CopyWithPopupBtn text={text}>
    <button className="clear_button">
      <span className="material-symbols-outlined" data-icon="file_copy" aria-hidden="true" />
    </button>
  </CopyWithPopupBtn>
);

export default NoteCopyBtn;
