import React, { useContext, useEffect, useRef, useState } from "react";
import {
  UploadRequestOption as RcCustomRequestOptions,
  RcFile,
} from "rc-upload/lib/interface";
import {
  Table,
  Button,
  message,
  Upload,
  Layout,
  Row,
  Col,
  Typography,
  Input,
  Form,
  Select,
  Space,
} from "antd";
import type { InputRef } from "antd";
import {
  InboxOutlined,
  DownloadOutlined,
  DeleteOutlined,
  CheckCircleTwoTone,
  SmileTwoTone,
  LoadingOutlined,
  SyncOutlined,
  FrownTwoTone,
  CodeOutlined,
} from "@ant-design/icons";
import { uploadFile, downloadFile, existFile, deleteFile } from "../../api/cos";
import type { TableProps } from "antd/lib/table";
import axios, { AxiosError } from "axios";
import { useUrl } from "../../api/hooks/url";
import * as graphql from "@/generated/graphql";
import { ContestProps } from ".";
import { FormInstance } from "antd/lib";
import NotJoined from "./Components/NotJoined";

/* ---------------- 接⼝和类型定义 ---------------- */
interface Item {
  key: string;
  codename: string;
  updatetime: string;
}
interface EditableRowProps {
  index: number;
}
interface EditableCellProps {
  title: React.ReactNode;
  editable: boolean;
  children: React.ReactNode;
  dataIndex: keyof Item;
  record: Item;
  handleSave: (record: Item) => void;
}
interface playertype {
  key: string;
  team_label: string;
  player_name: string;
  code_index: number;
  code_name: string;
  updatetime: string;
  operation: string;
  role: string;
}
interface datatype {
  key: React.Key;
  codename: string;
  updatetime: string;
}
interface TeamSoftwareCodeData {
  URL: string;
  created_at: string;
  updated_at: string;
  submission_count: number;
  team_name: string;
  team_leader: {
    realname: string;
    student_no: string;
  };
  members: Array<{
    realname: string;
    student_no: string;
  }>;
}

interface TeamSoftwareFinalData {
  URL: string;
  created_at: string;
  updated_at: string;
}

interface TeamRLCodeData {
  submit_id: string;
  team_id: string;
  created_at: string;
  url: string;
}

const SubmissionWindow: React.FC<{
  title: string;
  mode: string;
  defaultExpanded: boolean;
  collapsedMessage?: string;
  children: React.ReactNode;
}> = ({ title, mode, defaultExpanded, collapsedMessage, children }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const isDark = mode === "dark";
  const borderColor = isDark ? "#424242" : "#d9d9d9";
  const headerBackground = isDark ? "#1f1f1f" : "#fafafa";

  useEffect(() => {
    setExpanded(defaultExpanded);
  }, [defaultExpanded]);

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setExpanded((value) => !value);
          }
        }}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "10px 20px",
          backgroundColor: headerBackground,
          border: `1px solid ${borderColor}`,
          borderRadius: "4px",
          cursor: "pointer",
          marginBottom: expanded ? "0" : "20px",
        }}
      >
        <Typography.Text strong style={{ fontSize: "24px" }}>
          {title}
        </Typography.Text>
        <Space>
          {!expanded && collapsedMessage && (
            <Typography.Text type="warning">{collapsedMessage}</Typography.Text>
          )}
          <Typography.Text type="secondary">
            {expanded ? "收起" : "展开"}
          </Typography.Text>
        </Space>
      </div>
      {expanded && (
        <div
          style={{
            padding: "20px",
            border: `1px solid ${borderColor}`,
            borderTop: "none",
            borderBottomLeftRadius: "4px",
            borderBottomRightRadius: "4px",
            marginBottom: "20px",
          }}
        >
          <Space direction="vertical" style={{ width: "100%" }}>
            {children}
          </Space>
        </div>
      )}
    </div>
  );
};

/* ---------------- 不随渲染刷新的常量和组件 ---------------- */
const { Dragger } = Upload;
type ColumnsType<T> = TableProps<T>["columns"];
type EditableTableProps = Parameters<typeof Table>[0];
type ColumnTypes = Exclude<EditableTableProps["columns"], undefined>;
/* ---------------- 主页面 ---------------- */
const CodePage: React.FC<ContestProps> = ({ mode, user }) => {
  /* ---------------- States 和常量 Hooks ---------------- */

  //linqiushi
  const url = useUrl();
  const { Option } = Select;
  const { Paragraph } = Typography;
  const Contest_id = url.query.get("contest");
  const [sf_code, setSF_code] = useState("");
  const [finalCodeUrl, setFinalCodeUrl] = useState("");
  const codeIndexMap = new Map();

  const [isSelectingGlobalCode, setIsSelectingGlobalCode] = useState(false);
  const [selectedGlobalCodeId, setSelectedGlobalCodeId] = useState("");
  const [latestSoftwareCode, setLatestSoftwareCode] =
    useState<TeamSoftwareCodeData | null>(null);
  const [loadingLatestCode, setLoadingLatestCode] = useState(false);
  const [latestFinalSoftwareCode, setLatestFinalSoftwareCode] =
    useState<TeamSoftwareFinalData | null>(null);
  const [loadingLatestFinalCode, setLoadingLatestFinalCode] = useState(false);
  const [teamRLCodeSubmissions, setTeamRLCodeSubmissions] = useState<
    TeamRLCodeData[]
  >([]);
  const [loadingRLCodeSubmissions, setLoadingRLCodeSubmissions] =
    useState(false);
  const [codeDeadline, setCodeDeadline] = useState<string | null>(null);
  const [codeDeadlineCurrentTime, setCodeDeadlineCurrentTime] = useState<
    string | null
  >(null);
  const [finalDeadline, setFinalDeadline] = useState<string | null>(null);
  const [finalDeadlineCurrentTime, setFinalDeadlineCurrentTime] = useState<
    string | null
  >(null);
  /* ---------------- 从数据库获取数据的 Hooks ---------------- */
  //根据队员id查询队伍id

  // 利用teamid查询team的信息储存在teamdata中
  const { data: teamData } = graphql.useGetTeamQuery({
    variables: {
      user_uuid: user?.uuid!,
      contest_id: Contest_id,
    },
  });
  const teamid = teamData?.contest_team_member[0]?.contest_team.team_id!;

  const { data: contestSwitchData } = graphql.useGetContestSwitchSuspenseQuery({
    variables: {
      contest_id: Contest_id,
    },
  });

  const { data: GetTeamInfo } = graphql.useGetTeamInfoQuery({
    variables: {
      team_id: teamid,
    },
    skip: !teamid,
  });

  const { data: teamCodesData, error: teamCodesError } =
    graphql.useGetTeamCodesSubscription({
      variables: {
        team_id: teamid,
      },
      skip: !teamid,
    });

  const { data: teamPlayersData, refetch: refetchTeamPlayers } =
    graphql.useGetTeamPlayersSuspenseQuery({
      variables: {
        team_id: teamid,
      },
      skip: !teamid,
    });

  // 获取比赛状态
  const { data: contestData, error: contestError } =
    graphql.useGetContestInfoSuspenseQuery({
      variables: {
        contest_id: Contest_id,
      },
    });
  const contestName = contestData?.contest_by_pk?.name || "";
  const normalizedContestName = contestName.toUpperCase();
  const isSoftwareContest = normalizedContestName.startsWith("SOFT");
  const isRlContest = normalizedContestName.startsWith("RL");
  const usesSoftwareCodeUpload = isSoftwareContest || isRlContest;

  const { data: contestPlayersData } = graphql.useGetContestPlayersQuery({
    variables: {
      contest_id: Contest_id,
    },
  });

  //linqiushi:修改后的数据库
  const [AddTeamCode, { error: codeError }] = graphql.useAddTeamCodeMutation();

  //const [UpdateTeamSfCode] = graphql.useUpdateTeam_Sf_CodeMutation();

  const [updatePlayerCodes] = graphql.useUpdateTeamPlayerMutation();

  const [deleteTeamCode] = graphql.useDeleteTeamCodeMutation();

  const [updateTeamCodeName] = graphql.useUpdateTeamCodeNameMutation();

  /* ---------------- useEffect ---------------- */
  useEffect(() => {
    if (contestError) {
      console.log(contestError.message);
    }
  }, [contestError]);

  useEffect(() => {
    if (codeError) {
      console.log(codeError.message);
    }
  });

  useEffect(() => {
    if (teamCodesError) {
      console.log(teamCodesError.message);
    }
  });

  useEffect(() => {
    if (!Contest_id || !usesSoftwareCodeUpload) {
      setCodeDeadline(null);
      setCodeDeadlineCurrentTime(null);
      setFinalDeadline(null);
      setFinalDeadlineCurrentTime(null);
      return;
    }

    Promise.all([
      axios.post("/competition/get_software_contest_code_ddl", {
        contest_id: Contest_id,
      }),
      axios.post("/competition/get_software_contest_final_ddl", {
        contest_id: Contest_id,
      }),
    ])
      .then(([codeRes, finalRes]) => {
        setCodeDeadline(codeRes.data?.data?.deadline || null);
        setCodeDeadlineCurrentTime(codeRes.data?.data?.current_time || null);
        setFinalDeadline(finalRes.data?.data?.deadline || null);
        setFinalDeadlineCurrentTime(finalRes.data?.data?.current_time || null);
      })
      .catch((err) => {
        console.error("获取代码提交截止时间失败:", err);
      });
  }, [Contest_id, usesSoftwareCodeUpload]);

  useEffect(() => {
    if (!teamid || !isSoftwareContest) {
      setLatestFinalSoftwareCode(null);
      setFinalCodeUrl("");
      return;
    }

    setLoadingLatestFinalCode(true);
    axios
      .post("/competition/get_team_software_final_one", { team_id: teamid })
      .then((res) => {
        const data: TeamSoftwareFinalData | null = res.data?.data || null;
        setLatestFinalSoftwareCode(data);
        if (data?.URL) {
          setFinalCodeUrl(data.URL);
        }
      })
      .catch((err) => {
        console.error("获取终审代码失败:", err);
      })
      .finally(() => {
        setLoadingLatestFinalCode(false);
      });
  }, [teamid, isSoftwareContest]);
  // 获取最近提交的软件代码信息（SOFT 场景）
  useEffect(() => {
    const fetchLatestSoftwareCode = async () => {
      if (!teamid || !isSoftwareContest) {
        setLatestSoftwareCode(null);
        return;
      }
      setLoadingLatestCode(true);
      try {
        const response = await axios.post(
          `/competition/get_team_software_code_one`,
          {
            team_id: teamid,
          },
        );
        const data: TeamSoftwareCodeData | null = response.data?.data || null;
        setLatestSoftwareCode(data);
      } catch (error) {
        console.error("获取最近提交代码失败:", error);
      } finally {
        setLoadingLatestCode(false);
      }
    };
    fetchLatestSoftwareCode();
  }, [teamid, isSoftwareContest]);

  useEffect(() => {
    const fetchTeamRLCodeSubmissions = async () => {
      if (!teamid || !isRlContest) {
        setTeamRLCodeSubmissions([]);
        return;
      }

      setLoadingRLCodeSubmissions(true);
      try {
        const response = await axios.post(
          "/competition/get_team_RL_code_submissions",
          {
            team_id: teamid,
          },
        );
        setTeamRLCodeSubmissions(response.data?.data || []);
      } catch (error) {
        console.error("获取RL代码提交记录失败:", error);
      } finally {
        setLoadingRLCodeSubmissions(false);
      }
    };

    fetchTeamRLCodeSubmissions();
  }, [teamid, isRlContest]);

  if (!teamid) {
    return <NotJoined />;
  }

  /* ---------------- 业务逻辑函数 ---------------- */
  const open = contestSwitchData?.contest_by_pk?.code_upload_switch;
  const isBeforeCodeDeadline = codeDeadline
    ? new Date(codeDeadlineCurrentTime || new Date().toISOString()).getTime() <
      new Date(codeDeadline).getTime()
    : false;
  const isBeforeFinalDeadline = finalDeadline
    ? new Date(finalDeadlineCurrentTime || new Date().toISOString()).getTime() <
      new Date(finalDeadline).getTime()
    : false;
  const formattedCodeDeadline = codeDeadline
    ? new Date(codeDeadline).toLocaleString("zh-CN", { hour12: false })
    : "暂未设置";
  const formattedFinalDeadline = finalDeadline
    ? new Date(finalDeadline).toLocaleString("zh-CN", { hour12: false })
    : "暂未设置";
  const canSubmitCode = open === true && isBeforeCodeDeadline;
  const canSubmitFinal =
    open === true &&
    Boolean(codeDeadline) &&
    !isBeforeCodeDeadline &&
    isBeforeFinalDeadline;
  // 编译代码
  const EditableContext = React.createContext<FormInstance<any> | null>(null);
  const EditableRow: React.FC<EditableRowProps> = ({ index, ...props }) => {
    const [form] = Form.useForm();
    return (
      <Form form={form} component={false}>
        <EditableContext.Provider value={form}>
          <tr {...props}></tr>
        </EditableContext.Provider>
      </Form>
    );
  };
  const EditableCell: React.FC<EditableCellProps> = ({
    title,
    editable,
    children,
    dataIndex,
    record,
    handleSave,
    ...restProps
  }) => {
    const [editing, setEditing] = useState(false);
    const inputRef = useRef<InputRef>(null);
    const form = useContext(EditableContext)!;

    useEffect(() => {
      if (editing) {
        inputRef.current?.focus();
      }
    }, [editing]);

    const toggleEdit = () => {
      setEditing(!editing);
      form.setFieldsValue({ [dataIndex]: record[dataIndex] });
    };

    const save = async () => {
      try {
        const values = await form.validateFields();

        toggleEdit();
        handleSave({ ...record, ...values });
      } catch (errInfo) {
        console.log("Save failed:", errInfo);
      }
    };

    let childNode = children;

    if (editable) {
      childNode = editing ? (
        <Form.Item
          style={{ margin: 0 }}
          name={dataIndex}
          rules={[
            {
              required: true,
              message: `${title} is required.`,
            },
          ]}
        >
          <Input ref={inputRef} onPressEnter={save} onBlur={save} />
        </Form.Item>
      ) : (
        <div
          className="editable-cell-value-wrap"
          style={{ paddingRight: 24 }}
          onClick={toggleEdit}
        >
          {children}
        </div>
      );
    }

    return <td {...restProps}>{childNode}</td>;
  };

  const components = {
    body: {
      row: EditableRow,
      cell: EditableCell,
    },
  };

  const handleUpload = async (e: RcCustomRequestOptions) => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    const lang = (e.file as RcFile).name.split(".").slice(-1).join("");
    const codeName = (e.file as RcFile).name;
    try {
      if (lang === "cpp" || lang === "py") {
        const code_id = await handleCodeChange(lang, codeName);
        const codeUrl = `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.${lang}`;
        const result = await uploadFile(e.file, codeUrl);
        const xhr = new XMLHttpRequest();
        e.onSuccess!(result, xhr);

        //上传成功后发送编译请求
        if (lang === "cpp") {
          await axios.post("code/compile-start", {
            code_id: code_id,
          });
        }
      } else {
        e.onError!(new Error("不支持的文件类型"));
      }
    } catch (err) {
      e.onError!(new Error("上传失败"));
    }
  };

  const handleDownload = async (code_name: string, code_id: string) => {
    try {
      const cpp_exist = await existFile(
        `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.cpp`,
      );
      const py_exist = await existFile(
        `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.py`,
      );
      if ((cpp_exist && py_exist) || (!cpp_exist && !py_exist)) {
        message.error("文件管理错误");
      }
      if (cpp_exist) {
        const codefile = {
          filename: code_name,
          url: `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.cpp`,
        };
        message.info("开始下载:" + codefile.filename);
        downloadFile(codefile.url, codefile.filename);
      } else if (py_exist) {
        const codefile = {
          filename: code_name,
          url: `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.py`,
        };
        message.info("开始下载:" + codefile.filename);
        downloadFile(codefile.url, codefile.filename);
      }
    } catch (err) {
      message.error("下载失败");
      console.log(err);
    }
  };

  const handleDelete = async (code_id: string) => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    try {
      const cpp_exist = await existFile(
        `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.cpp`,
      );
      const py_exist = await existFile(
        `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.py`,
      );
      if ((cpp_exist && py_exist) || (!cpp_exist && !py_exist)) {
        message.error("文件管理错误");
      } else {
        if (cpp_exist) {
          await deleteFile(
            `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.cpp`,
          );
          //删除可执行文件
          await deleteFile(
            `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}`,
          );
        } else if (py_exist) {
          await deleteFile(
            `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.py`,
          );
        }
        await deleteFile(
          `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.log`,
        );
        //删除网络请求信息
        await deleteFile(
          `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.curl.log`,
        );

        await deleteTeamCode({
          variables: {
            code_id: code_id,
          },
        });

        message.success("删除成功");
      }
    } catch (err) {
      message.error("删除失败");
      console.log(err);
    }
  };
  const handleCodeChange = async (lang: string, codeName: string) => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    const response = await AddTeamCode({
      variables: {
        team_id: teamid!,
        code_name: codeName,
        language: lang,
        compile_status: lang === "py" ? "No Need" : "Waiting",
      },
    });
    return response.data?.insert_contest_team_code_one?.code_id;
  };

  const handleSfCodeChange = async () => {
    try {
      if (!open) {
        message.info("代码功能暂未开放");
        return;
      }

      if (!sf_code) {
        message.warning("请输入代码链接");
        return;
      }

      // 验证URL格式
      try {
        new URL(sf_code);
      } catch (e) {
        message.error("请输入有效的URL");
        return;
      }

      if (!latestSoftwareCode) {
        // 第一次上传，使用 add 路由
        await axios.post(`/competition/add_team_software_code`, {
          contest_id: Contest_id,
          team_id: teamid,
          code_url: sf_code,
        });
        message.success("代码提交成功！");
        // 刷新最近提交的代码信息
        const refreshResponse = await axios.post(
          `/competition/get_team_software_code_one`,
          {
            team_id: teamid,
          },
        );
        setLatestSoftwareCode(refreshResponse.data?.data || null);
        setSF_code("");
      } else {
        // 之后都使用 update 路由
        await axios.post(`/competition/update_team_software_code`, {
          team_id: teamid,
          code_url: sf_code,
        });
        message.success("代码更新成功！");
        // 刷新最近提交的代码信息
        const refreshResponse = await axios.post(
          `/competition/get_team_software_code_one`,
          {
            team_id: teamid,
          },
        );
        setLatestSoftwareCode(refreshResponse.data?.data || null);
        setSF_code("");
      }
    } catch (error) {
      console.error("提交失败:", error);
      message.error("提交失败，请重试！");
    }
  };

  const handleRLCodeChange = async () => {
    try {
      if (!open) {
        message.info("代码功能暂未开放");
        return;
      }

      if (!sf_code) {
        message.warning("请输入代码及权重链接");
        return;
      }

      try {
        new URL(sf_code);
      } catch (e) {
        message.error("请输入有效的URL");
        return;
      }

      if (!isBeforeCodeDeadline) {
        message.error("代码提交截止时间已过或尚未设置");
        return;
      }

      await axios.post("/competition/add_team_RL_code", {
        contest_id: Contest_id,
        team_id: teamid,
        code_url: sf_code,
      });
      message.success("代码及权重提交成功！");

      const refreshResponse = await axios.post(
        "/competition/get_team_RL_code_submissions",
        {
          team_id: teamid,
        },
      );
      setTeamRLCodeSubmissions(refreshResponse.data?.data || []);
      setSF_code("");
    } catch (error: any) {
      console.error("提交失败:", error);
      message.error(
        "提交失败: " + (error.response?.data?.error || error.message),
      );
    }
  };

  const handleFinalCodeChange = async () => {
    try {
      if (!open) {
        message.info("代码功能暂未开放");
        return;
      }

      const getRes = await axios.post(
        "/competition/get_team_software_final_one",
        {
          team_id: teamid!,
        },
      );

      if (getRes.data?.data) {
        await axios.post("/competition/update_team_software_final", {
          team_id: teamid!,
          code_url: finalCodeUrl,
        });
      } else {
        await axios.post("/competition/add_team_software_final", {
          contest_id: Contest_id,
          team_id: teamid!,
          code_url: finalCodeUrl,
        });
      }

      const refreshRes = await axios.post(
        "/competition/get_team_software_final_one",
        {
          team_id: teamid!,
        },
      );
      setLatestFinalSoftwareCode(refreshRes.data?.data || null);

      message.success("终审代码提交成功！");
    } catch (error: any) {
      console.error("提交失败:", error);
      message.error(
        "提交失败: " + (error.response?.data?.error || error.message),
      );
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setSF_code(e.target.value);
  };

  const handleFinalInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFinalCodeUrl(e.target.value);
  };

  const handleOnchange = async (info: any) => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    if (info.file.status === "done") {
      message.success("上传成功");
    } else if (info.file.status === "error") {
      message.error(`${info.file.name} 上传失败`);
    }
  };
  const handleGlobalCodeChange = async () => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    if (!selectedGlobalCodeId) {
      message.warning("请先选择一个代码");
      return;
    }

    try {
      // 获取所有角色的key
      const playerKeys = dataSourcePlayer.map((player) => player.key);

      // 为每个角色更新代码
      await Promise.all(
        playerKeys.map((key) =>
          updatePlayerCodes({
            variables: {
              team_id: teamid,
              player: key,
              code_id: selectedGlobalCodeId,
              role: teamPlayersData?.contest_team_player?.find(
                (code) => code.player === key,
              )?.role!,
            },
          }),
        ),
      );

      message.success("所有角色代码已更新");
      refetchTeamPlayers();
      setIsSelectingGlobalCode(false);
    } catch (error) {
      console.log(error);
      message.error("更新失败，请重试");
    }
  };
  const downloadCompile = async (code_id: string) => {
    try {
      const log_exist = await existFile(
        `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.log`,
      );
      if (log_exist) {
        const codefile = {
          filename:
            GetTeamInfo?.contest_team_by_pk?.team_name?.replace(
              /[&|\\*^%$'"#@-]/g,
              "",
            ) +
            "_" +
            teamCodesData?.contest_team_code[0].code_name +
            "_compile_log.txt",
          url: `${contestData?.contest_by_pk?.name}/code/${teamid}/${code_id}.log`,
        };
        message.info("开始下载:" + codefile.filename);
        downloadFile(codefile.url, codefile.filename);
      } else {
        message.error("编译信息不存在");
      }
    } catch (e) {
      const err = e as AxiosError;
      if (err.response?.status === 401) {
        message.error("认证失败");
      } else {
        message.error("未知错误");
      }
    }
  };

  const resetCodeName = async (
    newName: string,
    code_id: string,
    lang: string,
  ) => {
    if (!open) {
      message.info("代码功能暂未开放");
      return;
    }
    try {
      await updateTeamCodeName({
        variables: {
          code_id: code_id,
          code_name: newName + "." + lang,
        },
      });
      message.success("修改成功");
    } catch (err) {
      message.error("修改失败");
    }
  };

  const isEditingCode = (record: any) => record.key === isSelectingGlobalCode;

  teamCodesData?.contest_team_code.forEach((code, index) => {
    codeIndexMap.set(code.code_id, index + 1); // 存储 code_name 到 codeindex 的映射
  });

  const dataSourcePlayer = contestPlayersData?.contest_player
    ? [...contestPlayersData?.contest_player]
        .sort((a, b) => a.player_label.localeCompare(b.player_label))
        ?.map((item, index) => {
          const code = teamPlayersData?.contest_team_player.find(
            (code) => code.player === item.player_label,
          );
          return {
            key: item.player_label,
            team_label: item.team_label,
            code_index: codeIndexMap.get(code?.player_code?.code_id),
            code_name: code?.player_code?.code_name,
            player_name: item.player_label,
            updatetime: code?.player_code?.created_at,
            role: code?.role,
          } as playertype;
        })
    : [];

  const dataSourceCodes = teamCodesData?.contest_team_code.map(
    (item, index) => {
      return {
        key: index,
        codeindex: index + 1,
        codename: item as any,
        updatetime: item.created_at,
        compile_status: item.compile_status,
        compile_info: item,
        download: item,
        delete: item.code_id,
      } as datatype;
    },
  );
  /* ---------------- ⻚⾯组件 ---------------- */
  const columnsPlayer: ColumnsType<playertype> = [
    {
      title: "战队",
      width: "10%",
      dataIndex: "team_label",
    },
    {
      title: "角色",
      width: "10%",
      dataIndex: "player_name",
    },
    {
      title: "代码名",
      width: "15%",
      dataIndex: "code_name",
      render: (text, record) => {
        if (isEditingCode(record)) {
          return (
            <Select
              allowClear
              style={{ width: "100%" }}
              defaultValue={text}
              onChange={(value) => setSelectedGlobalCodeId(value)}
            >
              {teamCodesData?.contest_team_code
                .filter((item) => {
                  return (
                    item.compile_status === "No Need" ||
                    item.compile_status === "Completed"
                  );
                })
                .map((code, idx) => (
                  <Option
                    key={idx}
                    value={code.code_id}
                  >{`代码${codeIndexMap.get(code.code_id)} : ${code.code_name}`}</Option>
                ))}
            </Select>
          );
        }
        return text;
      },
    },
    {
      title: "代码上传时间",
      width: "15%",
      dataIndex: "updatetime",
      render: (updatetime: string) =>
        updatetime
          ? new Date(updatetime).toLocaleString("zh-CN", {
              hour12: false,
            })
          : "",
    },
  ];

  const columnsCodes: ColumnsType<datatype> = [
    {
      title: "代码编号",
      width: "10%",
      dataIndex: "codeindex",
    },
    {
      title: "代码名（点击修改）",
      width: "15%",
      dataIndex: "codename",
      render: (item: any) => {
        const [filename, lang] = item.code_name.split(".");
        return (
          <div style={{ display: "flex", alignItems: "center" }}>
            <Paragraph
              editable={
                open && {
                  onChange: (newName) => {
                    //检测文件名是否合法
                    if (newName === "") {
                      message.warning("文件名不能为空");
                      return;
                    }
                    const reg = /^[a-zA-Z0-9_]+$/;
                    if (!reg.test(newName)) {
                      message.warning("文件名只能包含字母、数字和下划线");
                      return;
                    }
                    resetCodeName(newName, item.code_id, lang);
                  },
                  triggerType: ["text"],
                }
              }
              code
            >
              {filename}
            </Paragraph>
            <Paragraph>.{lang}</Paragraph>
          </div>
        );
      },
    },

    {
      title: "代码上传时间",
      width: "15%",
      dataIndex: "updatetime",
      render: (updatetime: string) =>
        new Date(updatetime).toLocaleString("zh-CN", {
          hour12: false,
        }),
    },
    {
      title: "编译状态",
      width: "15%",
      dataIndex: "compile_status",
      render: (compile_status: string) => {
        function Status(compile_status: string) {
          switch (compile_status) {
            case "Completed":
              return (
                <Space>
                  <CheckCircleTwoTone twoToneColor="#52c41a" />
                  {compile_status}
                </Space>
              );
            case "No Need":
              return (
                <Space>
                  <SmileTwoTone twoToneColor="#52c41a" />
                  {compile_status}
                </Space>
              );
            case "Failed":
              return (
                <Space>
                  <FrownTwoTone twoToneColor="red" />
                  {compile_status}
                </Space>
              );
            case "Waiting":
              return (
                <Space>
                  <SyncOutlined spin />
                  {compile_status}
                </Space>
              );
            case "Compiling":
              return (
                <Space>
                  <LoadingOutlined spin />
                  {compile_status}
                </Space>
              );
          }
        }

        return Status(compile_status);
      },
    },
    {
      title: "编译信息",
      width: "15%",
      dataIndex: "compile_info",
      render: (item: any) => (
        <Row justify="start">
          <Button
            disabled={
              item.compile_status !== "Completed" &&
              item.compile_status !== "Failed"
            }
            onClick={() => {
              downloadCompile(item.code_id).catch((e) => {
                message.error("下载失败");
              });
            }}
          >
            <CodeOutlined />
            获取
          </Button>
        </Row>
      ),
    },
    {
      title: "下载代码",
      width: "15%",
      dataIndex: "download",
      render: (item: any) => (
        <Row justify="start">
          <Button onClick={() => handleDownload(item.code_name, item.code_id)}>
            <DownloadOutlined />
            下载
          </Button>
        </Row>
      ),
    },
    {
      title: "删除代码",
      width: "15%",
      dataIndex: "delete",
      render: (code_id: string) => (
        <Row justify="start">
          <Button
            disabled={!open}
            onClick={() => handleDelete(code_id)}
            type="primary"
            danger
          >
            <DeleteOutlined />
            删除
          </Button>
        </Row>
      ),
    },
  ];

  return (
    <Layout>
      {usesSoftwareCodeUpload ? (
        <>
          <Row>
            <Col span={2}></Col>
            <Col
              span={20}
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <SubmissionWindow
                title={isRlContest ? "代码及权重上传窗口" : "初审代码提交"}
                mode={mode}
                defaultExpanded={canSubmitCode}
                collapsedMessage={
                  canSubmitCode ? undefined : "不在提交代码时间范围内"
                }
              >
                <Typography.Text
                  type={isBeforeCodeDeadline ? "secondary" : "danger"}
                >
                  代码提交截止时间：{formattedCodeDeadline}
                </Typography.Text>
                {isRlContest ? (
                  <Table<TeamRLCodeData>
                    rowKey="submit_id"
                    loading={loadingRLCodeSubmissions}
                    dataSource={teamRLCodeSubmissions}
                    pagination={false}
                    scroll={{ x: "max-content" }}
                    locale={{ emptyText: "暂无提交的代码及权重" }}
                    columns={[
                      {
                        title: "提交时间",
                        dataIndex: "created_at",
                        width: "25%",
                        render: (createdAt: string) =>
                          new Date(createdAt).toLocaleString("zh-CN", {
                            hour12: false,
                          }),
                      },
                      {
                        title: "代码及权重链接",
                        dataIndex: "url",
                        render: (codeUrl: string) => (
                          <a
                            href={codeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {codeUrl}
                          </a>
                        ),
                      },
                    ]}
                  />
                ) : loadingLatestCode ? (
                  <p>加载中...</p>
                ) : latestSoftwareCode ? (
                  <div
                    style={{
                      border: "1px solid #d9d9d9",
                      borderRadius: "4px",
                      padding: "16px",
                      backgroundColor: "transparent",
                    }}
                  >
                    <p>
                      <strong>代码链接：</strong>{" "}
                      <a
                        href={latestSoftwareCode.URL}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {latestSoftwareCode.URL}
                      </a>
                    </p>
                    <p>
                      <strong>最后更新时间：</strong>{" "}
                      {new Date(latestSoftwareCode.updated_at).toLocaleString(
                        "zh-CN",
                      )}
                    </p>
                  </div>
                ) : (
                  <p style={{ color: "#999" }}>暂无提交的代码</p>
                )}
                <Input.TextArea
                  placeholder={
                    isRlContest
                      ? "请在此提交代码及权重的云盘或仓库链接~"
                      : "请在此提交云盘或仓库链接~"
                  }
                  value={sf_code}
                  onChange={handleInputChange}
                  style={{ marginBottom: "10px" }}
                  rows={4}
                />
                <Button
                  type="primary"
                  disabled={!canSubmitCode}
                  onClick={
                    isRlContest ? handleRLCodeChange : handleSfCodeChange
                  }
                  style={{ alignSelf: "flex-end" }}
                >
                  提交
                </Button>
              </SubmissionWindow>
              {isSoftwareContest && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    borderTop: "1px solid #f0f0f0",
                    marginTop: "20px",
                    paddingTop: "20px",
                  }}
                >
                  <SubmissionWindow
                    title="终审代码提交"
                    mode={mode}
                    defaultExpanded={canSubmitFinal}
                    collapsedMessage={
                      canSubmitFinal ? undefined : "不在提交代码时间范围内"
                    }
                  >
                    <Typography.Text
                      type={isBeforeFinalDeadline ? "secondary" : "danger"}
                    >
                      终审代码提交截止时间：{formattedFinalDeadline}
                    </Typography.Text>
                    {loadingLatestFinalCode ? (
                      <p>加载中...</p>
                    ) : latestFinalSoftwareCode ? (
                      <div
                        style={{
                          border: "1px solid #d9d9d9",
                          borderRadius: "4px",
                          padding: "16px",
                          backgroundColor: "transparent",
                        }}
                      >
                        <p>
                          <strong>代码链接：</strong>{" "}
                          <a
                            href={latestFinalSoftwareCode.URL}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {latestFinalSoftwareCode.URL}
                          </a>
                        </p>
                        <p>
                          <strong>最后更新时间：</strong>{" "}
                          {new Date(
                            latestFinalSoftwareCode.updated_at,
                          ).toLocaleString("zh-CN")}
                        </p>
                      </div>
                    ) : (
                      <p style={{ color: "#999" }}>暂无提交的终审代码</p>
                    )}
                    <Input.TextArea
                      placeholder="请在此提交终审代码云盘或仓库链接~"
                      value={finalCodeUrl}
                      onChange={handleFinalInputChange}
                      style={{ marginBottom: "10px" }}
                      rows={4}
                    />
                    <Button
                      type="primary"
                      disabled={!canSubmitFinal}
                      onClick={handleFinalCodeChange}
                      style={{ alignSelf: "flex-end" }}
                    >
                      提交
                    </Button>
                  </SubmissionWindow>
                </div>
              )}
            </Col>
          </Row>
        </>
      ) : (
        <>
          <br />
          <Row>
            <Col xs={0} md={2}></Col>
            <Col xs={24} md={20} style={{ padding: "0 16px" }}>
              <Typography.Title level={2}>角色代码选择</Typography.Title>
              <Space style={{ marginBottom: 16 }} wrap>
                {!isSelectingGlobalCode ? (
                  <Button
                    type="primary"
                    onClick={() => setIsSelectingGlobalCode(true)}
                    disabled={!open}
                  >
                    选择代码
                  </Button>
                ) : (
                  <>
                    <Select
                      allowClear
                      style={{ width: "100%", maxWidth: 300 }}
                      placeholder="选择要应用于所有角色的代码"
                      onChange={(value) => setSelectedGlobalCodeId(value)}
                    >
                      {teamCodesData?.contest_team_code
                        .filter((item) => {
                          return (
                            item.compile_status === "No Need" ||
                            item.compile_status === "Completed"
                          );
                        })
                        .map((code, idx) => (
                          <Option
                            key={idx}
                            value={code.code_id}
                          >{`代码${codeIndexMap.get(code.code_id)} : ${code.code_name}`}</Option>
                        ))}
                    </Select>
                    <Button
                      type="primary"
                      onClick={handleGlobalCodeChange}
                      disabled={!selectedGlobalCodeId}
                    >
                      确认
                    </Button>
                    <Button
                      onClick={() => {
                        setIsSelectingGlobalCode(false);
                        setSelectedGlobalCodeId("");
                      }}
                    >
                      取消
                    </Button>
                  </>
                )}
              </Space>
            </Col>
          </Row>
          <br />
          <Row>
            <Col xs={0} md={2}></Col>
            <Col xs={24} md={20} style={{ padding: "0 16px" }}>
              <Table
                components={components}
                rowClassName={() => "editable-row"}
                bordered
                dataSource={dataSourcePlayer}
                columns={columnsPlayer as ColumnTypes}
                scroll={{ x: "max-content" }}
              />
            </Col>
          </Row>
          <Row>
            <Col xs={0} md={2}></Col>
            <Col xs={24} md={20} style={{ padding: "0 16px" }}>
              <Typography.Title level={2}>我的代码库</Typography.Title>
            </Col>
          </Row>
          <br />
          <Row>
            <Col xs={0} md={2}></Col>
            <Col xs={24} md={20} style={{ padding: "0 16px" }}>
              <Dragger
                multiple
                disabled={!open}
                accept=".cpp,.py"
                customRequest={handleUpload}
                onChange={handleOnchange}
                showUploadList={false}
              >
                <p className="ant-upload-drag-icon">
                  <InboxOutlined />
                </p>
                <p className="ant-upload-text">拖拽上传AI.cpp或AI.py</p>
                <p className="ant-upload-hint">
                  支持同时上传多个文件，也可点击选择文件
                </p>
              </Dragger>
            </Col>
          </Row>
          <br />
          <br />
          <Row>
            <Col xs={0} md={2}></Col>
            <Col xs={24} md={20} style={{ padding: "0 16px" }}>
              <Table
                components={components}
                rowClassName={() => "editable-row"}
                bordered
                dataSource={dataSourceCodes}
                columns={columnsCodes as ColumnTypes}
                scroll={{ x: "max-content" }}
              />
            </Col>
          </Row>
        </>
      )}
    </Layout>
  );
};
export default CodePage;
