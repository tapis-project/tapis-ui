import AppAttributes from './AppAttributes';
import JobAttributes from './JobAttributes';
import TagsSettings from './TagsSettings';

const AdvancedSettings: React.FC = () => (
  <div>
    <hr />
    <AppAttributes />
    <hr />
    <JobAttributes />
    <hr />
    <TagsSettings />
  </div>
);

export default AdvancedSettings;
