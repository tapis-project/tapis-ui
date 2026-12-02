/* eslint-disable no-template-curly-in-string */
import { ToolbarModalProps } from '../AppsToolbar';
import { ErrorMessage, Form, Formik } from 'formik';
import { FormikInput } from '@tapis/tapisui-common';
import { FormikSelect } from '@tapis/tapisui-common';
import { useEffect, useCallback, useState } from 'react';
import styles from './CreateAppModal.module.scss';
import * as Yup from 'yup';
import { useQueryClient } from 'react-query';
import { Apps as Hooks } from '@tapis/tapisui-hooks';
import AdvancedSettings from './Settings/AdvancedSettings';
import { LoadingButton } from '@mui/lab';
import {
  Alert,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link as MuiLink,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import {
  RuntimeEnum,
  RuntimeOptionEnum,
  JobTypeEnum,
} from '@tapis/tapis-typescript-apps';

import {
  AppArgSpec,
  KeyValuePair,
  ParameterSetArchiveFilter,
  ParameterSetLogConfig,
  AppFileInput,
  AppFileInputArray,
} from '@tapis/tapis-typescript-apps';

type CreationStep = 'overview' | 'form' | 'confirmation';

type CreatedApp = {
  id: string;
  version: string;
};

const CreateAppModal: React.FC<ToolbarModalProps> = ({ toggle }) => {
  const queryClient = useQueryClient();
  const onSuccess = useCallback(() => {
    queryClient.invalidateQueries(Hooks.queryKeys.list);
  }, [queryClient]);

  const { isLoading, error, reset, createApp } = Hooks.useCreateApp();

  useEffect(() => {
    reset();
  }, [reset]);

  const [step, setStep] = useState<CreationStep>('overview');
  const [createdApp, setCreatedApp] = useState<CreatedApp | null>(null);
  const validationSchema = Yup.object({
    id: Yup.string()
      .min(1, 'ID must be at least 1 character long')
      .max(80, 'ID should not be longer than 80 characters')
      .matches(
        /^[a-zA-Z0-9_.-]+$/,
        "ID must contain only alphanumeric characters, '.', '_', or '-'"
      )
      .required('ID is a required field'),
    version: Yup.string()
      .min(1, 'Version must be at least 1 character long')
      .max(80, 'Version should not be longer than 80 characters')
      .matches(
        /^[a-zA-Z0-9_.-]+$/,
        "Version must contain only alphanumeric characters, '.', '_', or '-'"
      )
      .required('Version is a required field'),
    containerImage: Yup.string()
      .min(1, 'Container Image must be at least 1 character long')
      .max(256, 'Container Image should not be longer than 256 characters')
      .matches(
        /^[a-zA-Z0-9_.\-/:]+$/,
        "Container Image must contain only alphanumeric characters, '.', '_', '-', '/', ':'"
      )
      .required('Container Image is a required field'),
    description: Yup.string().max(
      2048,
      'Description should not be longer than 2048 characters'
    ),
    enabled: Yup.boolean(),
    locked: Yup.boolean(),
    runtimeVersion: Yup.string(),
    // runtime: Yup.string()
    //   .oneOf(runtimeValues)
    //   .required(),
    // runtimeOptions: Yup.string()
    //   .nullable(true)
    //   .oneOf([...runtimeOptionsValues, ''], 'Invalid runtime option')
    //   .when('runtime', {
    //     is: (val: string) => val !== 'DOCKER',
    //     then: (schema) => schema.required('runtimeOptions is required for SINGULARITY runtimes'),
    //     otherwise: (schema) => schema.notRequired(),
    //   }),
    maxJobs: Yup.number().integer('Max Jobs must be an integer').nullable(),
    maxJobsPerUser: Yup.number()
      .integer('Max Jobs Per User must be an integer')
      .nullable(),
    strictFileInputs: Yup.boolean(),
    tags: Yup.array().of(
      Yup.string().max(50, 'Tags should not be longer than 50 characters')
    ),
    jobAttributes: Yup.object({
      dynamicExecSystem: Yup.boolean(),
      execSystemId: Yup.string(),
      execSystemExecDir: Yup.string(),
      execSystemInputDir: Yup.string(),
      execSystemOutputDir: Yup.string(),
      execSystemLogicalQueue: Yup.string(),
      archiveSystemId: Yup.string(),
      archiveSystemDir: Yup.string(),
      archiveOnAppError: Yup.boolean(),
      isMpi: Yup.boolean(),
      mpiCmd: Yup.string(),
      cmdPrefix: Yup.string(),
      nodeCount: Yup.number()
        .integer()
        .min(1, 'Node count must be at least 1')
        .nullable(),
      coresPerNode: Yup.number()
        .integer()
        .min(1, 'Cores per node must be at least 1')
        .nullable(),
      memoryMB: Yup.number()
        .integer()
        .min(1, 'Memory in MB must be at least 1')
        .nullable(),
      maxMinutes: Yup.number()
        .integer()
        .min(1, 'Max minutes must be at least 1')
        .nullable(),
      parameterSet: Yup.object({
        envVariables: Yup.array(
          Yup.object({
            key: Yup.string()
              .min(1)
              .required('A key name is required for this environment variable'),
            value: Yup.string().required(
              'A value is required for this environment variable'
            ),
          })
        ),
        archiveFilter: Yup.object({
          includes: Yup.array(
            Yup.string()
              .min(1)
              .required('A pattern must be specified for this include')
          ),
          excludes: Yup.array(
            Yup.string()
              .min(1)
              .required('A pattern must be specified for this exclude')
          ),
          includeLaunchFiles: Yup.boolean(),
        }),
        fileInputs: Yup.array().of(
          Yup.object().shape({
            name: Yup.string().min(1).required('A fileInput name is required'),
            targetPath: Yup.string()
              .min(1)
              .required('A targetPath is required'),
            autoMountLocal: Yup.boolean(),
          })
        ),
        fileInputArrays: Yup.array().of(
          Yup.object().shape({
            name: Yup.string()
              .min(1)
              .required('A fileInputArray name is required'),
            targetDir: Yup.string().min(1).required('A targetDir is required'),
          })
        ),
      }),
    }),
  });

  const initialValues = {
    // Top Level Attributes
    id: '',
    version: '1.0',
    containerImage: '',
    description: undefined,
    runtime: undefined,
    runtimeOptions: undefined,
    jobType: undefined,

    // Advanced Attributes
    // eslint-disable-next-line no-template-curly-in-string
    owner: '${apiUserId}',
    enabled: true,
    locked: false,
    runtimeVersion: undefined,
    maxJobs: -1,
    maxJobsPerUser: -1,
    strictFileInputs: false,
    tags: [],

    jobAttributes: {
      description: '',
      dynamicExecSystem: false,
      execSystemConstraints: undefined,
      execSystemId: undefined,
      execSystemExecDir: undefined,
      execSystemInputDir: undefined,
      execSystemOutputDir: undefined,
      execSystemLogicalQueue: undefined,

      archiveSystemId: undefined,
      archiveSystemDir: undefined,
      archiveOnAppError: true,
      isMpi: undefined,
      mpiCmd: undefined,
      cmdPrefix: undefined,

      parameterSet: {
        appArgs: undefined,
        containerArgs: undefined,
        schedulerOptions: undefined,
        envVariables: undefined,
        archiveFilter: undefined,
        logConfig: undefined,
      },
      fileInputs: undefined,
      fileInputArrays: undefined,
      nodeCount: undefined,
      coresPerNode: undefined,
      memoryMB: undefined,
      maxMinutes: undefined,
    },
  };

  const onSubmit = ({
    id,
    version,
    containerImage,
    description,
    runtime,
    runtimeOptions,
    jobType,
    owner,
    enabled,
    locked,
    runtimeVersion,
    maxJobs,
    maxJobsPerUser,
    strictFileInputs,
    tags,
    jobAttributes: {
      // eslint-disable-next-line @typescript-eslint/no-redeclare
      // description,
      dynamicExecSystem,
      execSystemConstraints,
      execSystemId,
      execSystemExecDir,
      execSystemInputDir,
      execSystemOutputDir,
      execSystemLogicalQueue,
      archiveSystemId,
      archiveSystemDir,
      archiveOnAppError,
      isMpi,
      mpiCmd,
      cmdPrefix,
      parameterSet: {
        appArgs,
        containerArgs,
        schedulerOptions,
        envVariables,
        archiveFilter,
        logConfig,
      },
      fileInputs,
      fileInputArrays,
      nodeCount,
      coresPerNode,
      memoryMB,
      maxMinutes,
    },
  }: {
    id: string;
    version: string;
    containerImage: string;
    description: string | undefined;
    runtime: RuntimeEnum | undefined;
    runtimeOptions: RuntimeOptionEnum | undefined;
    jobType: JobTypeEnum | undefined;
    owner: string | undefined;
    enabled: boolean | undefined;
    locked: boolean | undefined;
    runtimeVersion: string | undefined;
    maxJobs: number | undefined;
    maxJobsPerUser: number | undefined;
    strictFileInputs: boolean | undefined;
    tags: string[] | undefined;

    // jobAttributes: JobAttributes;
    jobAttributes: {
      // jobDescription: string | undefined;
      dynamicExecSystem: boolean | undefined;
      execSystemConstraints: string[] | undefined;
      execSystemId: string | undefined;
      execSystemExecDir: string | undefined;
      execSystemInputDir: string | undefined;
      execSystemOutputDir: string | undefined;
      execSystemLogicalQueue: string | undefined;
      archiveSystemId: string | undefined;
      archiveSystemDir: string | undefined;
      archiveOnAppError: boolean | undefined;
      isMpi: boolean | undefined;
      mpiCmd: string | undefined;
      cmdPrefix: string | undefined;
      // parameterSet: ParameterSet;
      parameterSet: {
        appArgs: Array<AppArgSpec> | undefined;
        containerArgs: Array<AppArgSpec> | undefined;
        schedulerOptions: Array<AppArgSpec> | undefined;
        envVariables: Array<KeyValuePair> | undefined;
        archiveFilter: ParameterSetArchiveFilter | undefined;
        logConfig: ParameterSetLogConfig | undefined;
      };
      fileInputs: Array<AppFileInput> | undefined;
      fileInputArrays: AppFileInputArray[] | undefined;
      nodeCount: number | undefined;
      coresPerNode: number | undefined;
      memoryMB: number | undefined;
      maxMinutes: number | undefined;
    };
  }) => {
    const runtimeOptionsArray = runtimeOptions ? [runtimeOptions] : undefined;

    createApp(
      {
        reqPostApp: {
          id,
          version,
          containerImage,
          description,
          runtime,
          runtimeOptions: runtimeOptionsArray,
          jobType,
          owner,
          enabled,
          locked,
          runtimeVersion,
          maxJobs,
          maxJobsPerUser,
          strictFileInputs,

          tags,
          jobAttributes: {
            // eslint-disable-next-line @typescript-eslint/no-redeclare
            // jobDescription,
            dynamicExecSystem,
            execSystemConstraints,
            execSystemId,
            execSystemExecDir,
            execSystemInputDir,
            execSystemOutputDir,
            execSystemLogicalQueue,
            archiveSystemId,
            archiveSystemDir,
            archiveOnAppError,
            isMpi,
            mpiCmd,
            cmdPrefix,
            parameterSet: {
              appArgs,
              containerArgs,
              schedulerOptions,
              envVariables,
              archiveFilter,
              logConfig,
            },
            fileInputs,
            fileInputArrays,
            nodeCount,
            coresPerNode,
            memoryMB,
            maxMinutes,
          },
        },
      },
      true,
      {
        onSuccess: () => {
          onSuccess();
          setCreatedApp({ id, version });
          setStep('confirmation');
        },
      }
    );
  };

  return (
    <Dialog
      open={true}
      onClose={toggle}
      aria-labelledby="dialog-title"
      aria-describedby="A modal for creating an app"
      maxWidth={false} // disables the default maxWidth constraints
      fullWidth={false} // prevents auto-stretching to 100%
      PaperProps={{
        style: {
          width: 'min(calc(60vw + 48px), calc(100vw - 32px))',
          height: 'min(48rem, calc(100vh - 64px))',
        },
      }}
    >
      <DialogTitle id="dialog-title">
        {step === 'overview' && 'App Creation Overview'}
        {step === 'form' && 'Create App Form'}
        {step === 'confirmation' && 'App Created'}
      </DialogTitle>
      <DialogContent>
        {step === 'overview' && (
          <Box sx={{ display: 'grid', gap: 2 }}>
            <Typography>
              Tapis applications let you define software that can be executed on
              computing resources through the TACC portal.
            </Typography>

            <Box>
              <Typography variant="subtitle1" component="h2" fontWeight={600}>
                How it works
              </Typography>
              <Box component="ol" sx={{ mt: 1, mb: 0, pl: 3 }}>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Define your application
                  </Typography>{' '}
                  - Provide a container image and application configuration.
                </li>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Choose where it runs
                  </Typography>{' '}
                  - Select an execution system that supports your application.
                </li>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Run your application
                  </Typography>{' '}
                  - Once registered, submit jobs using your application.
                </li>
              </Box>
            </Box>

            <Box>
              <Typography variant="subtitle1" component="h2" fontWeight={600}>
                Make sure you have the following
              </Typography>
              <Box component="ul" sx={{ mt: 1, mb: 0, pl: 3 }}>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Tapis account and access:
                  </Typography>{' '}
                  You must be authenticated against the correct Tapis tenant and
                  authorized to create applications.
                </li>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Container image:
                  </Typography>{' '}
                  Know the image name and tag, such as{' '}
                  <Box component="code">docker.io/hello-world:latest</Box>. The
                  image must be accessible to the execution environment.
                </li>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Execution system access:
                  </Typography>{' '}
                  To run jobs, you&apos;ll need access to an execution system
                  with <Box component="code">canExec</Box> enabled and
                  appropriate permissions.
                </li>
                <li>
                  <Typography component="span" fontWeight={600}>
                    Additional permissions:
                  </Typography>{' '}
                  Some systems require additional credentials, allocations, or
                  permission to access files and software.
                </li>
              </Box>
            </Box>

            <Box>
              <Typography variant="subtitle1" component="h2" fontWeight={600}>
                Learn more
              </Typography>
              <Box component="ul" sx={{ mt: 1, mb: 0, pl: 3 }}>
                <li>
                  <MuiLink
                    href="https://tapis.readthedocs.io/en/latest/technical/apps.html"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Tapis Applications documentation
                  </MuiLink>
                </li>
                <li>
                  <MuiLink
                    href="https://tapis.readthedocs.io/en/latest/technical/jobs.html#container-runtimes"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Container runtimes documentation
                  </MuiLink>
                </li>
              </Box>
            </Box>
          </Box>
        )}
        {step === 'form' && (
          <div className={styles['modal-settings']}>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error.message}
              </Alert>
            )}
            <Formik
              initialValues={initialValues}
              validationSchema={validationSchema}
              onSubmit={onSubmit}
            >
              {(formikProps) => (
                <Form id="newapp-form">
                  <ErrorMessage
                    name="name"
                    component="div"
                    className="field-error"
                  />
                  <FormikInput
                    name="id"
                    label="Application ID"
                    required={true}
                    description="A short application name that is unique within the tenant. ID and version together identify an app version."
                    aria-label="Input"
                  />
                  <FormikInput
                    name="version"
                    label="Application Version"
                    required={true}
                    description="The application version. ID and version must be unique within the tenant; semantic versioning is recommended."
                    aria-label="Input"
                  />
                  <FormikInput
                    name="containerImage"
                    description="Required reference to the container image or ZIP payload that Tapis runs."
                    label="Container Image"
                    required={true}
                    aria-label="Input"
                  />
                  <FormikInput
                    name="description"
                    label="Description"
                    required={false}
                    description="An optional, more detailed description of the application."
                    aria-label="Input"
                  />
                  <FormikSelect
                    name="runtime"
                    description="Runtime used to execute the application: DOCKER, SINGULARITY, or ZIP. The service default is DOCKER."
                    label="Runtime Type"
                    required={false}
                    data-testid="runtime"
                  >
                    <option defaultValue={''}>Please select a runtime</option>
                    <option value={RuntimeEnum.Docker}>
                      DOCKER (container image for Docker systems)
                    </option>
                    <option value={RuntimeEnum.Singularity}>
                      SINGULARITY (Apptainer image for HPC systems)
                    </option>
                    <option value={RuntimeEnum.Zip}>
                      ZIP (host-compatible executable archive)
                    </option>
                  </FormikSelect>

                  {formikProps.values.runtime !== RuntimeEnum.Docker && (
                    <FormikSelect
                      name="runtimeOptions"
                      description="Options that apply to the selected runtime. For SINGULARITY, select SINGULARITY_RUN."
                      label="Runtime Options"
                      required={false}
                      data-testid="runtimeOptions"
                    >
                      <option defaultValue={''}>
                        Please select a runtime option
                      </option>
                      <option value={RuntimeOptionEnum.None}>
                        NONE (use the runtime default)
                      </option>
                      <option value={RuntimeOptionEnum.SingularityRun}>
                        SINGULARITY_RUN (run a Singularity image's runscript)
                      </option>
                    </FormikSelect>
                  )}

                  <AdvancedSettings />
                </Form>
              )}
            </Formik>
          </div>
        )}
        {step === 'confirmation' && createdApp && (
          <Box sx={{ py: 1, display: 'grid', gap: 2 }}>
            <Typography>
              Your app was created successfully.{' '}
              <RouterLink to={`/apps/${createdApp.id}/${createdApp.version}`}>
                Open {createdApp.id}:{createdApp.version}
              </RouterLink>
            </Typography>
            <Box>
              <Typography variant="subtitle2" component="h2" gutterBottom>
                Publish this app
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Open the app, find the Sharing &amp; Access section, and select
                “make public.” This makes the app available to everyone in the
                tenant.
              </Typography>
            </Box>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {step === 'overview' && (
          <>
            <LoadingButton onClick={toggle}>Cancel</LoadingButton>
            <LoadingButton
              onClick={() => setStep('form')}
              variant="contained"
              autoFocus
            >
              Continue
            </LoadingButton>
          </>
        )}
        {step === 'form' && (
          <>
            <LoadingButton onClick={toggle}>Cancel</LoadingButton>
            <LoadingButton
              type="submit"
              form="newapp-form"
              loading={isLoading}
              variant="contained"
              autoFocus
            >
              Create App
            </LoadingButton>
          </>
        )}
        {step === 'confirmation' && (
          <LoadingButton onClick={toggle} variant="contained" autoFocus>
            Done
          </LoadingButton>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default CreateAppModal;
